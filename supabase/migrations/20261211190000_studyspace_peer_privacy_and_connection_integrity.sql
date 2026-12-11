-- Close peer-connection identity mutation and align discovery/public profile reads
-- with the existing guardian/eligibility checks.
begin;

-- A recipient may only update the response fields. All identity and pair-key
-- columns are immutable to authenticated clients after INSERT. Explicitly
-- revoke column-level grants too: table-level REVOKE does not remove them.
revoke update on table public.student_connections from authenticated;
revoke update (id, requester_id, addressee_id, created_at, pair_high, pair_low)
  on table public.student_connections from authenticated;
grant update (status, updated_at)
  on table public.student_connections to authenticated;

-- Keep the recipient-only pending-response policy. The column-level grant above
-- prevents a client from substituting either participant while accepting.
drop policy if exists student_connections_recipient_respond
  on public.student_connections;
create policy student_connections_recipient_respond
  on public.student_connections
  for update to authenticated
  using (
    addressee_id = (select auth.uid())
    and status = 'pending'
  )
  with check (
    addressee_id = (select auth.uid())
    and status in ('accepted', 'rejected')
    and (
      status = 'rejected'
      or (
        (select private.studyspace_peer_chat_eligible((select auth.uid())))
        and (select private.studyspace_peer_chat_eligible(requester_id))
      )
    )
  );

-- Learners may always withdraw visibility. Enabling public visibility requires
-- the same adult-or-separately-consented guardian eligibility as the leaderboard.
create or replace function public.set_studyspace_leaderboard_visibility(p_is_visible boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := (select auth.uid());
  v_visible boolean := coalesce(p_is_visible, false);
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;

  if v_visible and not private.studyspace_leaderboard_eligible(v_user) then
    raise exception 'Verified adult status or separate guardian leaderboard consent is required to enable public visibility';
  end if;

  insert into public.student_leaderboard_preferences(learner_id, is_visible, updated_at)
  values (v_user, v_visible, pg_catalog.now())
  on conflict (learner_id) do update
    set is_visible = excluded.is_visible,
        updated_at = pg_catalog.now();

  return v_visible;
end;
$function$;

-- Return only opted-in, currently eligible profiles. Hidden, ineligible and
-- nonexistent IDs all produce no row, avoiding an unnecessary existence oracle.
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

-- Peer search is available only to eligible peers and only returns eligible
-- targets. can_invite remains in the response for client compatibility.
create or replace function public.search_studyspace_learners(p_query text)
returns table (
  learner_id uuid,
  display_name text,
  institution text,
  education_level text,
  grade text,
  curriculum text,
  country text,
  can_invite boolean
)
language plpgsql
stable
security definer
set search_path = 'public', 'private', 'pg_temp'
as $function$
declare
  v_query text := left(btrim(coalesce(p_query, '')), 60);
begin
  if not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  if char_length(v_query) < 2 then
    return;
  end if;
  -- Keep the platform's minimum learner age (9+) explicit here rather than
  -- relying on the broader shared peer-chat helper, which checks adult/guardian
  -- eligibility but does not itself enforce the lower age boundary.
  if not exists (
    select 1
    from public.profiles caller
    where caller.id = (select auth.uid())
      and caller.role = 'learner'
      and caller.account_status = 'active'
      and caller.date_of_birth is not null
      and extract(year from age(timezone('Africa/Mbabane', now())::date, caller.date_of_birth)) >= 9
  ) or not private.studyspace_peer_chat_eligible((select auth.uid())) then
    return;
  end if;

  return query
  select
    p.id,
    coalesce(nullif(btrim(p.preferred_name), ''), nullif(btrim(p.full_name), ''), 'Learner'),
    case when coalesce(pref.is_visible, false) then coalesce(p.institution, '') else '' end,
    case when coalesce(pref.is_visible, false) then coalesce(p.education_level, '') else '' end,
    case when coalesce(pref.is_visible, false) then coalesce(p.grade, '') else '' end,
    case when coalesce(pref.is_visible, false) then coalesce(p.curriculum, '') else '' end,
    case when coalesce(pref.is_visible, false) then coalesce(p.country, '') else '' end,
    true
  from public.profiles p
  left join public.student_leaderboard_preferences pref
    on pref.learner_id = p.id
  where p.role = 'learner'
    and p.account_status = 'active'
    and p.id <> (select auth.uid())
    and p.date_of_birth is not null
    and extract(year from age(timezone('Africa/Mbabane', now())::date, p.date_of_birth)) >= 9
    and private.studyspace_peer_chat_eligible(p.id)
    and (
      coalesce(p.preferred_name, '') ilike '%' || v_query || '%'
      or coalesce(p.full_name, '') ilike '%' || v_query || '%'
      or coalesce(p.student_id, '') ilike '%' || v_query || '%'
    )
  order by
    case when upper(coalesce(p.student_id, '')) = upper(v_query) then 0
      when lower(coalesce(p.preferred_name, '')) = lower(v_query) then 1
      when lower(coalesce(p.full_name, '')) = lower(v_query) then 2 else 3 end,
    p.preferred_name, p.full_name
  limit 15;
end;
$function$;

commit;
