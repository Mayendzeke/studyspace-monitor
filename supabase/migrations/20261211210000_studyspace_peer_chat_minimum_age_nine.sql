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

-- Pair keys are used by the unique-pair index and must be derived from the two
-- participant IDs. INSERT privileges alone otherwise let a caller reverse or
-- randomize the keys to bypass the one-request-per-pair uniqueness rule.
alter table public.student_connections
  add constraint student_connections_pair_keys_match_participants
  check (
    pair_low = least(requester_id, addressee_id)
    and pair_high = greatest(requester_id, addressee_id)
  ) not valid;
alter table public.student_connections
  validate constraint student_connections_pair_keys_match_participants;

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

-- Notifications are created by the private SECURITY DEFINER emitter. Clients
-- should only be able to set their own read timestamp, never rewrite content,
-- routing, owner, entity or idempotency key.
revoke insert, update, delete on table public.studyspace_notifications from authenticated;
revoke update (
  id, user_id, category, title, body, action_page, entity_id, event_key, created_at, read_at
) on table public.studyspace_notifications from authenticated;
grant update (read_at) on table public.studyspace_notifications to authenticated;

commit;
