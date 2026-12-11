-- Enforce Study Space's minimum learner age across every peer-chat path.
-- This helper is shared by friend requests, direct messages, group invitations,
-- group membership, group message reads/sends, discovery and notifications.
begin;

create or replace function private.studyspace_peer_chat_eligible(p_learner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_learner
      and p.role = 'learner'
      and p.account_status = 'active'
      and p.date_of_birth is not null
      and extract(
        year from pg_catalog.age(
          pg_catalog.timezone('Africa/Mbabane', pg_catalog.now())::date,
          p.date_of_birth
        )
      ) >= 9
      and (
        extract(
          year from pg_catalog.age(
            pg_catalog.timezone('Africa/Mbabane', pg_catalog.now())::date,
            p.date_of_birth
          )
        ) >= 18
        or exists (
          select 1
          from public.guardian_verifications gv
          where gv.learner_id = p.id
            and gv.approval_status = 'approved'
            and gv.consent_given = true
            and gv.verified_at is not null
        )
      )
  );
$function$;


-- The public-profile details RPC is also callable directly with arbitrary IDs.
-- Require an eligible caller as well as the existing target opt-in/eligibility
-- checks so an under-age account cannot enumerate opted-in peer details.
create or replace function public.get_studyspace_friend_public_details(p_learner_ids uuid[])
returns table (
  learner_id uuid,
  is_visible boolean,
  institution_type text,
  avatar_path text,
  xp_total bigint,
  awards jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  if not private.studyspace_peer_chat_eligible((select auth.uid())) then
    return;
  end if;
  if p_learner_ids is null or cardinality(p_learner_ids) = 0 then
    return;
  end if;
  if cardinality(p_learner_ids) > 24 then
    raise exception 'Request no more than 24 learner profiles at once';
  end if;

  return query
  select
    p.id,
    true,
    coalesce(p.institution_type, ''),
    p.avatar_path,
    xp.total_xp,
    award_list.items
  from public.profiles p
  join public.student_leaderboard_preferences pref
    on pref.learner_id = p.id and pref.is_visible is true
  left join lateral (
    select greatest(0, coalesce(sum(e.points), 0))::bigint as total_xp
    from public.student_xp_events e
    where e.learner_id = p.id
  ) xp on true
  left join lateral (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'award_year', a.award_year,
          'award_rank', a.award_rank,
          'school_name', a.school_name_snapshot,
          'xp_reward', a.xp_reward,
          'access_months', a.access_months
        ) order by a.award_year desc, a.award_rank
      ),
      '[]'::jsonb
    ) as items
    from public.studyspace_annual_school_awards a
    where a.learner_id = p.id
  ) award_list on true
  where p.id = any(p_learner_ids)
    and p.id <> (select auth.uid())
    and p.role = 'learner'
    and p.account_status = 'active'
    and private.studyspace_leaderboard_eligible(p.id);
end;
$function$;

-- Pair keys are used by the unique-pair index and must be derived from the two
-- participant IDs. INSERT privileges alone otherwise let a caller reverse or
-- randomize the keys to bypass the one-request-per-pair uniqueness rule.
create or replace function public.set_studyspace_connection_pair_keys()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.requester_id is null or new.addressee_id is null then
    raise exception 'Both friend-request participants are required';
  end if;
  new.pair_low := least(new.requester_id, new.addressee_id);
  new.pair_high := greatest(new.requester_id, new.addressee_id);
  return new;
end;
$$;

revoke all on function public.set_studyspace_connection_pair_keys() from public, anon, authenticated;
drop trigger if exists student_connections_pair_keys_before_insert on public.student_connections;
create trigger student_connections_pair_keys_before_insert
  before insert on public.student_connections
  for each row execute function public.set_studyspace_connection_pair_keys();

-- Backfill any earlier client inserts that omitted or misordered pair keys.
-- Abort safely if duplicate participant pairs already exist; do not discard requests.
do $$
begin
  if exists (
    select 1
    from public.student_connections
    group by least(requester_id, addressee_id), greatest(requester_id, addressee_id)
    having count(*) > 1
  ) then
    raise exception 'Duplicate friend-request participant pairs need manual reconciliation before canonicalizing pair keys';
  end if;
end;
$$;

update public.student_connections
set pair_low = least(requester_id, addressee_id),
    pair_high = greatest(requester_id, addressee_id)
where pair_low is distinct from least(requester_id, addressee_id)
   or pair_high is distinct from greatest(requester_id, addressee_id);

alter table public.student_connections
  alter column pair_low set not null,
  alter column pair_high set not null;

alter table public.student_connections
  add constraint student_connections_pair_keys_match_participants
  check (
    pair_low is not null
    and pair_high is not null
    and pair_low = least(requester_id, addressee_id)
    and pair_high = greatest(requester_id, addressee_id)
  );

-- Storage policies must apply the same authorization as the message rows.
-- Without these checks, a participant could fetch an attachment even when
-- the direct-message or group-message SELECT policy no longer permits the row.
drop policy if exists direct_message_attachments_participant_read on storage.objects;
create policy direct_message_attachments_participant_read
  on storage.objects
  for select to authenticated
  using (
    bucket_id = 'studyspace-direct-messages'
    and (
      (
        split_part(name, '/', 1) = (select auth.uid())::text
        and (select public.is_active_studyspace_learner())
      )
      or exists (
        select 1
        from public.direct_messages m
        where m.attachment_path = objects.name
          and (
            (
              m.sender_id = (select auth.uid())
              and (select public.can_message_studyspace_user(m.recipient_id))
            )
            or (
              m.recipient_id = (select auth.uid())
              and (select public.can_message_studyspace_user(m.sender_id))
            )
          )
      )
    )
  );

drop policy if exists studyspace_group_attachment_read on storage.objects;
create policy studyspace_group_attachment_read
  on storage.objects
  for select to authenticated
  using (
    bucket_id = 'studyspace-direct-messages'
    and exists (
      select 1
      from public.studyspace_group_messages gm
      where gm.attachment_path = objects.name
        and (
          (select public.is_studyspace_admin())
          or (
            public.is_studyspace_group_member(gm.group_id, (select auth.uid()))
            and public.studyspace_group_peer_eligible((select auth.uid()))
          )
        )
    )
  );


-- Do not expose ineligible learner identities or presence through group rosters
-- and receipt lists after the shared peer-chat gate is applied.
drop policy if exists studyspace_group_members_view on public.studyspace_group_members;
create policy studyspace_group_members_view
  on public.studyspace_group_members
  for select to authenticated
  using (
    learner_id = (select auth.uid())
    or (select public.is_studyspace_admin())
    or (
      private.studyspace_peer_chat_eligible((select auth.uid()))
      and public.is_studyspace_group_member(group_id, (select auth.uid()))
      and private.studyspace_peer_chat_eligible(learner_id)
    )
  );

drop policy if exists studyspace_group_receipts_update on public.studyspace_group_message_receipts;
create policy studyspace_group_receipts_update
  on public.studyspace_group_message_receipts
  for update to authenticated
  using (
    learner_id = (select auth.uid())
    and private.studyspace_peer_chat_eligible((select auth.uid()))
  )
  with check (
    learner_id = (select auth.uid())
    and private.studyspace_peer_chat_eligible((select auth.uid()))
  );

drop policy if exists studyspace_group_receipts_view on public.studyspace_group_message_receipts;
create policy studyspace_group_receipts_view
  on public.studyspace_group_message_receipts
  for select to authenticated
  using (
    learner_id = (select auth.uid())
    or (select public.is_studyspace_admin())
    or (
      private.studyspace_peer_chat_eligible((select auth.uid()))
      and private.studyspace_peer_chat_eligible(learner_id)
      and exists (
        select 1
        from public.studyspace_group_messages gm
        where gm.id = studyspace_group_message_receipts.message_id
          and gm.sender_id = (select auth.uid())
          and public.is_studyspace_group_member(gm.group_id, (select auth.uid()))
      )
    )
  );

drop policy if exists studyspace_group_receipts_write on public.studyspace_group_message_receipts;
create policy studyspace_group_receipts_write
  on public.studyspace_group_message_receipts
  for insert to authenticated
  with check (
    learner_id = (select auth.uid())
    and private.studyspace_peer_chat_eligible((select auth.uid()))
    and exists (
      select 1
      from public.studyspace_group_messages gm
      where gm.id = studyspace_group_message_receipts.message_id
        and gm.sender_id <> (select auth.uid())
        and (
          (select public.is_studyspace_admin())
          or public.is_studyspace_group_member(gm.group_id, (select auth.uid()))
        )
    )
  );

create or replace function public.get_studyspace_group_members(p_group_id uuid)
returns table (
  user_id uuid,
  display_name text,
  grade text,
  last_seen_at timestamptz
)
language plpgsql
stable
security definer
set search_path = 'public', 'pg_temp'
as $function$
begin
  if not public.is_studyspace_admin()
    and (
      not private.studyspace_peer_chat_eligible((select auth.uid()))
      or not public.is_studyspace_group_member(p_group_id, (select auth.uid()))
    ) then
    raise exception 'You are not an eligible member of this group';
  end if;

  return query
  select
    p.id,
    coalesce(nullif(btrim(p.preferred_name), ''), nullif(btrim(p.full_name), ''), 'Student'),
    coalesce(p.grade, ''),
    up.last_seen_at
  from public.studyspace_group_members gm
  join public.profiles p on p.id = gm.learner_id
  left join public.studyspace_user_presence up on up.user_id = p.id
  where gm.group_id = p_group_id
    and gm.membership_status = 'active'
    and (
      (select public.is_studyspace_admin())
      or private.studyspace_peer_chat_eligible(p.id)
    )
  order by p.preferred_name, p.full_name;
end;
$function$;

-- Presence is also a peer-discovery surface. Keep own/admin visibility, and
-- require both eligible participants plus active shared-group membership for
-- group-based presence visibility.
drop policy if exists studyspace_user_presence_read on public.studyspace_user_presence;
create policy studyspace_user_presence_read
  on public.studyspace_user_presence
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_studyspace_admin())
    or (select public.can_message_studyspace_user(user_id))
    or (
      private.studyspace_peer_chat_eligible((select auth.uid()))
      and private.studyspace_peer_chat_eligible(user_id)
      and exists (
        select 1
        from public.studyspace_group_members mine
        join public.studyspace_group_members theirs
          on theirs.group_id = mine.group_id
        where mine.learner_id = (select auth.uid())
          and mine.membership_status = 'active'
          and theirs.learner_id = studyspace_user_presence.user_id
          and theirs.membership_status = 'active'
      )
    )
  );

-- Notifications are created by the private SECURITY DEFINER emitter. Clients
-- should only be able to set their own read timestamp, never rewrite content,
-- routing, owner, entity or idempotency key.
revoke insert, update, delete on table public.studyspace_notifications from authenticated;
-- Existing column-level INSERT grants survive a table-level REVOKE, so revoke
-- INSERT explicitly for every column as well. Preserve SELECT and the
-- narrowly-scoped read_at UPDATE grant required by the Student app.
revoke insert (
  id, user_id, category, title, body, action_page, entity_id, event_key, created_at, read_at
) on table public.studyspace_notifications from authenticated;
revoke update (
  id, user_id, category, title, body, action_page, entity_id, event_key, created_at, read_at
) on table public.studyspace_notifications from authenticated;
grant update (read_at) on table public.studyspace_notifications to authenticated;

commit;
