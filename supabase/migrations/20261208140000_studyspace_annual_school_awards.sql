-- Annual school awards: immutable cutoff ranking, account-bound one-time QR codes and audited redemption.
-- The cron job retries during the Eswatini 20-31 December window so the official EMIS
-- directory can be imported and verified before awards are issued.

create table if not exists public.studyspace_annual_school_awards (
  id uuid primary key default gen_random_uuid(),
  school_institution_id uuid not null references public.studyspace_institutions(id) on delete restrict,
  school_name_snapshot text not null,
  school_source_version text,
  learner_id uuid not null references public.profiles(id) on delete cascade,
  learner_name_snapshot text not null,
  award_year integer not null check (award_year between 2026 and 2100),
  award_rank smallint not null check (award_rank between 1 and 5),
  xp_total_snapshot bigint not null check (xp_total_snapshot >= 0),
  xp_reward integer not null check (xp_reward in (50,100)),
  access_months smallint not null check (access_months in (0,1,3,6)),
  cutoff_at timestamptz not null,
  award_expires_at timestamptz not null,
  code_hash text check (code_hash is null or code_hash ~ '^[0-9a-f]{32}$'),
  code_issued_at timestamptz,
  code_expires_at timestamptz,
  redeemed_at timestamptz,
  redeemed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (school_institution_id, award_year, award_rank),
  unique (learner_id, award_year),
  check ((redeemed_at is null and redeemed_by is null) or (redeemed_at is not null and redeemed_by is not null))
);

create index if not exists studyspace_annual_awards_learner_year_idx
  on public.studyspace_annual_school_awards(learner_id, award_year desc);
create index if not exists studyspace_annual_awards_school_year_idx
  on public.studyspace_annual_school_awards(school_institution_id, award_year, award_rank);

alter table public.studyspace_annual_school_awards enable row level security;
drop policy if exists studyspace_annual_awards_own_read on public.studyspace_annual_school_awards;
create policy studyspace_annual_awards_own_read on public.studyspace_annual_school_awards
  for select to authenticated using (learner_id = (select auth.uid()));
drop policy if exists studyspace_annual_awards_admin_read on public.studyspace_annual_school_awards;
create policy studyspace_annual_awards_admin_read on public.studyspace_annual_school_awards
  for select to authenticated using ((select public.is_studyspace_admin()));
revoke all on public.studyspace_annual_school_awards from anon, authenticated;
grant select on public.studyspace_annual_school_awards to authenticated;

create or replace function private.generate_studyspace_annual_school_awards(p_year integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_cutoff timestamptz;
  v_award_expires_at timestamptz;
  v_verified_school_count integer := 0;
  v_created integer := 0;
begin
  if p_year is null or p_year < 2026 or p_year > extract(year from pg_catalog.timezone('Africa/Mbabane', v_now))::integer then
    raise exception 'The award year is invalid';
  end if;
  if v_now < pg_catalog.make_timestamptz(p_year,12,20,0,0,0,'Africa/Mbabane') then
    raise exception 'Annual school awards can only be generated from 20 December in Eswatini';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studyspace-annual-school-awards:' || p_year::text, 0));
  v_cutoff := pg_catalog.make_timestamptz(p_year,12,19,23,59,59,'Africa/Mbabane');
  v_award_expires_at := pg_catalog.make_timestamptz(p_year + 1,1,31,23,59,59,'Africa/Mbabane');

  select count(*)::integer into v_verified_school_count
  from public.studyspace_institutions i
  where i.country = 'Eswatini'
    and i.institution_type in ('primary_school','secondary_school','combined_school')
    and i.verification_status = 'verified'
    and i.metadata->>'dataset' = 'emis_school_directory';

  if v_verified_school_count < 993 then
    raise exception 'Annual awards are paused: import and verify all 993 official EMIS school records first. Currently verified: %', v_verified_school_count;
  end if;

  with eligible as (
    select
      i.id as school_institution_id,
      i.name as school_name_snapshot,
      i.source_version as school_source_version,
      p.id as learner_id,
      coalesce(nullif(btrim(p.preferred_name),''), p.full_name) as learner_name_snapshot,
      coalesce(sum(x.points),0)::bigint as xp_total_snapshot,
      p.created_at as learner_created_at
    from public.profiles p
    join public.studyspace_institutions i
      on i.normalized_name = lower(regexp_replace(btrim(coalesce(p.institution,'')), '\s+', ' ', 'g'))
    left join public.student_xp_events x
      on x.learner_id = p.id and x.created_at <= v_cutoff
    where p.role = 'learner'
      and p.account_status = 'active'
      and p.institution_type = 'School'
      and p.institution is not null
      and btrim(p.institution) <> ''
      and i.country = 'Eswatini'
      and i.institution_type in ('primary_school','secondary_school','combined_school')
      and i.verification_status = 'verified'
      and i.metadata->>'dataset' = 'emis_school_directory'
    group by i.id, i.name, i.source_version, p.id, p.preferred_name, p.full_name, p.created_at
  ), ranked as (
    select e.*,
      row_number() over (
        partition by e.school_institution_id
        order by e.xp_total_snapshot desc, e.learner_created_at asc, e.learner_id asc
      )::smallint as award_rank
    from eligible e
    where e.xp_total_snapshot > 0
  )
  insert into public.studyspace_annual_school_awards (
    school_institution_id, school_name_snapshot, school_source_version,
    learner_id, learner_name_snapshot, award_year, award_rank,
    xp_total_snapshot, xp_reward, access_months, cutoff_at, award_expires_at
  )
  select
    r.school_institution_id, r.school_name_snapshot, r.school_source_version,
    r.learner_id, r.learner_name_snapshot, p_year, r.award_rank,
    r.xp_total_snapshot,
    case when r.award_rank = 5 then 100 else 50 end,
    case r.award_rank when 1 then 6 when 2 then 3 when 3 then 1 else 0 end,
    v_cutoff, v_award_expires_at
  from ranked r
  where r.award_rank <= 5
  on conflict do nothing;

  get diagnostics v_created = row_count;
  return pg_catalog.jsonb_build_object(
    'award_year', p_year,
    'cutoff_at', v_cutoff,
    'verified_emis_schools', v_verified_school_count,
    'awards_created', v_created,
    'award_expires_at', v_award_expires_at
  );
end;
$function$;

revoke all on function private.generate_studyspace_annual_school_awards(integer) from public, anon, authenticated;

create or replace function public.run_studyspace_annual_school_awards(p_year integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not public.is_studyspace_admin() then
    raise exception 'Founder or authorised Monitor access is required';
  end if;
  return private.generate_studyspace_annual_school_awards(p_year);
end;
$function$;

create or replace function public.issue_studyspace_annual_award_code(p_award_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := (select auth.uid());
  v_award public.studyspace_annual_school_awards%rowtype;
  v_code text;
  v_now timestamptz := pg_catalog.clock_timestamp();
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active Study Space learner account is required';
  end if;
  if p_award_id is null then raise exception 'Select a valid annual award'; end if;
  perform private.enforce_studyspace_gamification_rate_limit('annual_award_code_issue', 5, 60);

  select * into v_award
  from public.studyspace_annual_school_awards a
  where a.id = p_award_id and a.learner_id = v_user
  for update;

  if not found or v_award.redeemed_at is not null or v_award.award_expires_at <= v_now then
    raise exception 'This annual award is unavailable, expired or already redeemed';
  end if;

  v_code := upper(substr(encode(extensions.gen_random_bytes(16),'hex'),1,20));
  update public.studyspace_annual_school_awards
  set code_hash = pg_catalog.md5(v_code),
      code_issued_at = v_now,
      code_expires_at = least(v_now + interval '7 days', v_award.award_expires_at)
  where id = p_award_id;

  return v_code;
end;
$function$;

create or replace function public.redeem_studyspace_annual_school_award(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_code text := upper(btrim(coalesce(p_code,'')));
  v_award public.studyspace_annual_school_awards%rowtype;
  v_profile public.profiles%rowtype;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_new_expiry timestamptz;
begin
  if v_actor is null or (not public.is_studyspace_admin() and not public.is_active_studyspace_learner()) then
    raise exception 'An active learner or authorised Monitor account is required';
  end if;
  if v_code !~ '^[A-F0-9]{20}$' then raise exception 'Enter a valid annual award code'; end if;
  perform private.enforce_studyspace_gamification_rate_limit('annual_award_redeem', 10, 60);

  select * into v_award
  from public.studyspace_annual_school_awards a
  where a.code_hash = pg_catalog.md5(v_code)
    and a.code_expires_at > v_now
    and a.award_expires_at > v_now
    and a.redeemed_at is null
  for update;

  if not found then raise exception 'The annual award code is invalid, expired or already used'; end if;
  if not public.is_studyspace_admin() and v_award.learner_id <> v_actor then
    raise exception 'This award code belongs to another learner account';
  end if;

  select * into v_profile
  from public.profiles p
  where p.id = v_award.learner_id and p.role = 'learner' and p.account_status = 'active'
  for update;
  if not found then raise exception 'The award recipient account is not active'; end if;

  update public.studyspace_annual_school_awards
  set redeemed_at = v_now, redeemed_by = v_actor
  where id = v_award.id;

  if v_award.xp_reward > 0 then
    insert into public.student_xp_events(learner_id,event_key,event_type,points,metadata)
    values (
      v_award.learner_id,
      'annual-school-award:' || v_award.award_year::text || ':' || v_award.award_rank::text,
      'admin_adjustment',
      v_award.xp_reward,
      pg_catalog.jsonb_build_object(
        'source','annual_school_award',
        'award_year',v_award.award_year,
        'school',v_award.school_name_snapshot,
        'rank',v_award.award_rank,
        'xp_total_snapshot',v_award.xp_total_snapshot,
        'redeemed_by',v_actor
      )
    )
    on conflict (learner_id,event_key) do nothing;
  end if;

  if v_award.access_months > 0 then
    v_new_expiry := greatest(
      coalesce(v_profile.subscription_expires_at, v_profile.trial_expires_at, v_now),
      v_now
    ) + pg_catalog.make_interval(months => v_award.access_months);

    update public.profiles
    set subscription_tier = coalesce(nullif(subscription_tier,''),'monthly'),
        subscription_expires_at = v_new_expiry,
        updated_at = v_now
    where id = v_award.learner_id;
  end if;

  return pg_catalog.jsonb_build_object(
    'success',true,
    'award_year',v_award.award_year,
    'school',v_award.school_name_snapshot,
    'rank',v_award.award_rank,
    'xp_reward',v_award.xp_reward,
    'access_months',v_award.access_months,
    'subscription_expires_at',v_new_expiry,
    'redeemed_at',v_now
  );
end;
$function$;

revoke all on function public.run_studyspace_annual_school_awards(integer) from public, anon;
revoke all on function public.issue_studyspace_annual_award_code(uuid) from public, anon;
revoke all on function public.redeem_studyspace_annual_school_award(text) from public, anon;
grant execute on function public.run_studyspace_annual_school_awards(integer) to authenticated;
grant execute on function public.issue_studyspace_annual_award_code(uuid) to authenticated;
grant execute on function public.redeem_studyspace_annual_school_award(text) to authenticated;

do $schedule$
declare
  v_job record;
begin
  for v_job in select jobid from cron.job where jobname = 'studyspace-annual-school-awards' loop
    perform cron.unschedule(v_job.jobid);
  end loop;
  -- pg_cron uses GMT here: 22:05 UTC on Dec 19 is 00:05 in Eswatini on Dec 20.
  -- Daily retries through Dec 31 allow the official 993-school import to finish.
  perform cron.schedule(
    'studyspace-annual-school-awards',
    '5 22 19-30 12 *',
    $command$select private.generate_studyspace_annual_school_awards(extract(year from pg_catalog.timezone('Africa/Mbabane', pg_catalog.now()))::integer);$command$
  );
end;
$schedule$;


-- Allow a learner to read their own visibility preference; only opted-in rows are public.
alter table public.student_leaderboard_preferences enable row level security;
drop policy if exists student_leaderboard_preferences_visible_read on public.student_leaderboard_preferences;
create policy student_leaderboard_preferences_visible_read on public.student_leaderboard_preferences
  for select to authenticated
  using (public.is_active_studyspace_learner() and (learner_id = (select auth.uid()) or is_visible = true));
revoke all on public.student_leaderboard_preferences from anon, authenticated;
grant select on public.student_leaderboard_preferences to authenticated;

-- Learner-controlled public profile details for People You May Know.
-- XP, earned awards and profile images remain private unless the learner opts in.
create or replace function public.set_studyspace_leaderboard_visibility(p_visible boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare v_user uuid := (select auth.uid());
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  insert into public.student_leaderboard_preferences(learner_id,is_visible,updated_at)
  values (v_user, coalesce(p_visible,false), pg_catalog.now())
  on conflict (learner_id) do update
    set is_visible = excluded.is_visible, updated_at = pg_catalog.now();
  return coalesce(p_visible,false);
end;
$function$;

create or replace function public.get_studyspace_friend_public_details(p_learner_ids uuid[])
returns table(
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
  if p_learner_ids is null or cardinality(p_learner_ids) = 0 then return; end if;
  if cardinality(p_learner_ids) > 24 then raise exception 'Request no more than 24 learner profiles at once'; end if;

  return query
  select
    p.id,
    coalesce(pref.is_visible,false),
    case when coalesce(pref.is_visible,false) then coalesce(p.institution_type,'') else '' end,
    case when coalesce(pref.is_visible,false) then p.avatar_path else null end,
    case when coalesce(pref.is_visible,false) then xp.total_xp else null end,
    case when coalesce(pref.is_visible,false) then award_list.items else '[]'::jsonb end
  from public.profiles p
  left join public.student_leaderboard_preferences pref on pref.learner_id = p.id
  left join lateral (
    select greatest(0,coalesce(sum(e.points),0))::bigint as total_xp
    from public.student_xp_events e where e.learner_id = p.id
  ) xp on true
  left join lateral (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'award_year',a.award_year,
          'award_rank',a.award_rank,
          'school_name',a.school_name_snapshot,
          'xp_reward',a.xp_reward,
          'access_months',a.access_months
        ) order by a.award_year desc,a.award_rank
      ),
      '[]'::jsonb
    ) as items
    from public.studyspace_annual_school_awards a
    where a.learner_id = p.id
  ) award_list on true
  where p.id = any(p_learner_ids)
    and p.id <> (select auth.uid())
    and p.role = 'learner'
    and p.account_status = 'active';
end;
$function$;

revoke all on function public.set_studyspace_leaderboard_visibility(boolean) from public, anon;
revoke all on function public.get_studyspace_friend_public_details(uuid[]) from public, anon;
grant execute on function public.set_studyspace_leaderboard_visibility(boolean) to authenticated;
grant execute on function public.get_studyspace_friend_public_details(uuid[]) to authenticated;

drop policy if exists studyspace_avatars_visible_profiles_read on storage.objects;
create policy studyspace_avatars_visible_profiles_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'studyspace-avatars'
    and public.is_active_studyspace_learner()
    and exists (
      select 1
      from public.student_leaderboard_preferences pref
      join public.profiles p on p.id = pref.learner_id
      where p.id::text = (storage.foldername(name))[1]
        and p.role = 'learner'
        and p.account_status = 'active'
        and pref.is_visible = true
    )
  );


-- Apply the same opt-in preference to school and academic details in peer discovery.
create or replace function public.get_studyspace_friend_overview()
returns table(request_id uuid, learner_id uuid, display_name text, institution text, education_level text, grade text, curriculum text, country text, status text, direction text, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = 'public','private','pg_temp'
as $function$
begin
  if not public.is_active_studyspace_learner() then raise exception 'An active learner account is required'; end if;
  if not private.studyspace_peer_chat_eligible(auth.uid()) then return; end if;
  return query
  select c.id,p.id,
    coalesce(nullif(btrim(p.preferred_name),''),nullif(btrim(p.full_name),''),'Student'),
    case when coalesce(pref.is_visible,false) then coalesce(p.institution,'') else '' end,
    case when coalesce(pref.is_visible,false) then coalesce(p.education_level,'') else '' end,
    case when coalesce(pref.is_visible,false) then coalesce(p.grade,'') else '' end,
    case when coalesce(pref.is_visible,false) then coalesce(p.curriculum,'') else '' end,
    case when coalesce(pref.is_visible,false) then coalesce(p.country,'') else '' end,
    c.status,
    case when c.status='accepted' then 'friend' when c.status='rejected' then 'closed'
      when c.addressee_id=auth.uid() then 'incoming' else 'outgoing' end,
    c.created_at
  from public.student_connections c
  join public.profiles p on p.id=case when c.requester_id=auth.uid() then c.addressee_id else c.requester_id end
  left join public.student_leaderboard_preferences pref on pref.learner_id=p.id
  where (c.requester_id=auth.uid() or c.addressee_id=auth.uid())
    and c.status in ('pending','accepted','rejected')
    and p.role='learner' and p.account_status='active'
    and private.studyspace_peer_chat_eligible(p.id)
  order by case when c.status='accepted' then 0 when c.status='pending' then 1 else 2 end,
    lower(coalesce(p.preferred_name,p.full_name,'')),c.created_at desc;
end;
$function$;

create or replace function public.get_studyspace_friend_suggestions(p_limit integer default 12)
returns table(learner_id uuid, display_name text, institution text, education_level text, grade text, curriculum text, country text, shared_subjects integer, can_invite boolean)
language plpgsql
stable
security definer
set search_path = 'public','private','pg_temp'
as $function$
declare
  me public.profiles%rowtype;
  safe_limit integer := least(greatest(coalesce(p_limit,12),1),24);
begin
  if not public.is_active_studyspace_learner() then raise exception 'An active learner account is required'; end if;
  if not private.studyspace_peer_chat_eligible(auth.uid()) then return; end if;
  select * into me from public.profiles where id=auth.uid();
  if not found then return; end if;
  return query
  select p.id,
    coalesce(nullif(btrim(p.preferred_name),''),nullif(btrim(p.full_name),''),'Student'),
    case when coalesce(pref.is_visible,false) then coalesce(p.institution,'') else '' end,
    case when coalesce(pref.is_visible,false) then coalesce(p.education_level,'') else '' end,
    case when coalesce(pref.is_visible,false) then coalesce(p.grade,'') else '' end,
    case when coalesce(pref.is_visible,false) then coalesce(p.curriculum,'') else '' end,
    case when coalesce(pref.is_visible,false) then coalesce(p.country,'') else '' end,
    (select count(*)::integer from public.student_subjects mine
      join public.student_subjects theirs on lower(btrim(mine.name))=lower(btrim(theirs.name))
      where mine.learner_id=auth.uid() and theirs.learner_id=p.id),
    true
  from public.profiles p
  left join public.student_leaderboard_preferences pref on pref.learner_id=p.id
  where p.role='learner' and p.account_status='active' and p.id<>auth.uid()
    and private.studyspace_peer_chat_eligible(p.id)
    and not exists (
      select 1 from public.student_connections c
      where (c.requester_id=auth.uid() and c.addressee_id=p.id)
         or (c.addressee_id=auth.uid() and c.requester_id=p.id)
    )
  order by
    case when coalesce(pref.is_visible,false) and nullif(btrim(me.institution),'') is not null
      and lower(btrim(p.institution))=lower(btrim(me.institution)) then 0 else 1 end,
    case when coalesce(pref.is_visible,false) and nullif(btrim(me.grade),'') is not null
      and lower(btrim(p.grade))=lower(btrim(me.grade)) then 0 else 1 end,
    case when coalesce(pref.is_visible,false) and nullif(btrim(me.curriculum),'') is not null
      and lower(btrim(p.curriculum))=lower(btrim(me.curriculum)) then 0 else 1 end,
    (select count(*)::integer from public.student_subjects mine
      join public.student_subjects theirs on lower(btrim(mine.name))=lower(btrim(theirs.name))
      where mine.learner_id=auth.uid() and theirs.learner_id=p.id) desc,
    lower(coalesce(p.preferred_name,p.full_name,''))
  limit safe_limit;
end;
$function$;

create or replace function public.search_studyspace_learners(p_query text)
returns table(learner_id uuid, display_name text, institution text, education_level text, grade text, curriculum text, country text, can_invite boolean)
language plpgsql
stable
security definer
set search_path = 'public','private','pg_temp'
as $function$
declare v_query text := left(btrim(coalesce(p_query,'')),60);
begin
  if not public.is_active_studyspace_learner() then raise exception 'An active learner account is required'; end if;
  if char_length(v_query)<2 then return; end if;
  return query
  select p.id,
    coalesce(nullif(btrim(p.preferred_name),''),nullif(btrim(p.full_name),''),'Learner'),
    case when coalesce(pref.is_visible,false) then coalesce(p.institution,'') else '' end,
    case when coalesce(pref.is_visible,false) then coalesce(p.education_level,'') else '' end,
    case when coalesce(pref.is_visible,false) then coalesce(p.grade,'') else '' end,
    case when coalesce(pref.is_visible,false) then coalesce(p.curriculum,'') else '' end,
    case when coalesce(pref.is_visible,false) then coalesce(p.country,'') else '' end,
    private.studyspace_peer_chat_eligible(auth.uid()) and private.studyspace_peer_chat_eligible(p.id)
  from public.profiles p
  left join public.student_leaderboard_preferences pref on pref.learner_id=p.id
  where p.role='learner' and p.account_status='active' and p.id<>auth.uid()
    and (coalesce(p.preferred_name,'') ilike '%'||v_query||'%'
      or coalesce(p.full_name,'') ilike '%'||v_query||'%'
      or coalesce(p.student_id,'') ilike '%'||v_query||'%')
  order by case when upper(coalesce(p.student_id,''))=upper(v_query) then 0
    when lower(coalesce(p.preferred_name,''))=lower(v_query) then 1
    when lower(coalesce(p.full_name,''))=lower(v_query) then 2 else 3 end,
    p.preferred_name,p.full_name
  limit 15;
end;
$function$;

comment on table public.studyspace_annual_school_awards is 'Annual top-five XP awards per verified Eswatini school, ranked from the official XP ledger at the 19 December cutoff.';
comment on column public.studyspace_annual_school_awards.code_hash is 'Hash of the account-bound one-time QR/code token; raw tokens are returned only at issue time.';
comment on column public.studyspace_annual_school_awards.award_expires_at is 'Final redemption deadline for the award, set to 31 January in the following year.';
 then raise exception 'Enter a valid annual award code'; end if;
  perform private.enforce_studyspace_gamification_rate_limit('annual_award_redeem', 10, 60);

  select * into v_award
  from public.studyspace_annual_school_awards a
  where a.code_hash = pg_catalog.md5(v_code)
    and a.code_expires_at > v_now
    and a.award_expires_at > v_now
    and a.redeemed_at is null
  for update;

  if not found then raise exception 'The annual award code is invalid, expired or already used'; end if;
  if not public.is_studyspace_admin() and v_award.learner_id <> v_actor then
    raise exception 'This award code belongs to another learner account';
  end if;

  select * into v_profile
  from public.profiles p
  where p.id = v_award.learner_id and p.role = 'learner' and p.account_status = 'active'
  for update;
  if not found then raise exception 'The award recipient account is not active'; end if;

  update public.studyspace_annual_school_awards
  set redeemed_at = v_now, redeemed_by = v_actor
  where id = v_award.id;

  if v_award.xp_reward > 0 then
    insert into public.student_xp_events(learner_id,event_key,event_type,points,metadata)
    values (
      v_award.learner_id,
      'annual-school-award:' || v_award.award_year::text || ':' || v_award.award_rank::text,
      'admin_adjustment',
      v_award.xp_reward,
      pg_catalog.jsonb_build_object(
        'source','annual_school_award',
        'award_year',v_award.award_year,
        'school',v_award.school_name_snapshot,
        'rank',v_award.award_rank,
        'xp_total_snapshot',v_award.xp_total_snapshot,
        'redeemed_by',v_actor
      )
    )
    on conflict (learner_id,event_key) do nothing;
  end if;

  if v_award.access_months > 0 then
    v_new_expiry := greatest(
      coalesce(v_profile.subscription_expires_at, v_profile.trial_expires_at, v_now),
      v_now
    ) + pg_catalog.make_interval(months => v_award.access_months);

    update public.profiles
    set subscription_tier = coalesce(nullif(subscription_tier,''),'monthly'),
        subscription_expires_at = v_new_expiry,
        updated_at = v_now
    where id = v_award.learner_id;
  end if;

  return pg_catalog.jsonb_build_object(
    'success',true,
    'award_year',v_award.award_year,
    'school',v_award.school_name_snapshot,
    'rank',v_award.award_rank,
    'xp_reward',v_award.xp_reward,
    'access_months',v_award.access_months,
    'subscription_expires_at',v_new_expiry,
    'redeemed_at',v_now
  );
end;
$function$;

revoke all on function public.run_studyspace_annual_school_awards(integer) from public, anon;
revoke all on function public.issue_studyspace_annual_award_code(uuid) from public, anon;
revoke all on function public.redeem_studyspace_annual_school_award(text) from public, anon;
grant execute on function public.run_studyspace_annual_school_awards(integer) to authenticated;
grant execute on function public.issue_studyspace_annual_award_code(uuid) to authenticated;
grant execute on function public.redeem_studyspace_annual_school_award(text) to authenticated;

do $schedule$
declare
  v_job record;
begin
  for v_job in select jobid from cron.job where jobname = 'studyspace-annual-school-awards' loop
    perform cron.unschedule(v_job.jobid);
  end loop;
  -- pg_cron uses GMT here: 22:05 UTC on Dec 19 is 00:05 in Eswatini on Dec 20.
  -- Daily retries through Dec 31 allow the official 993-school import to finish.
  perform cron.schedule(
    'studyspace-annual-school-awards',
    '5 22 19-30 12 *',
    $command$select private.generate_studyspace_annual_school_awards(extract(year from pg_catalog.timezone('Africa/Mbabane', pg_catalog.now()))::integer);$command$
  );
end;
$schedule$;


-- Allow a learner to read their own visibility preference; only opted-in rows are public.
alter table public.student_leaderboard_preferences enable row level security;
drop policy if exists student_leaderboard_preferences_visible_read on public.student_leaderboard_preferences;
create policy student_leaderboard_preferences_visible_read on public.student_leaderboard_preferences
  for select to authenticated
  using (learner_id = (select auth.uid()) or is_visible = true);
revoke all on public.student_leaderboard_preferences from anon, authenticated;
grant select on public.student_leaderboard_preferences to authenticated;

-- Learner-controlled public profile details for People You May Know.
-- XP, earned awards and profile images remain private unless the learner opts in.
create or replace function public.set_studyspace_leaderboard_visibility(p_visible boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare v_user uuid := (select auth.uid());
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  insert into public.student_leaderboard_preferences(learner_id,is_visible,updated_at)
  values (v_user, coalesce(p_visible,false), pg_catalog.now())
  on conflict (learner_id) do update
    set is_visible = excluded.is_visible, updated_at = pg_catalog.now();
  return coalesce(p_visible,false);
end;
$function$;

create or replace function public.get_studyspace_friend_public_details(p_learner_ids uuid[])
returns table(
  learner_id uuid,
  is_visible boolean,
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
  if p_learner_ids is null or cardinality(p_learner_ids) = 0 then return; end if;
  if cardinality(p_learner_ids) > 24 then raise exception 'Request no more than 24 learner profiles at once'; end if;

  return query
  select
    p.id,
    coalesce(pref.is_visible,false),
    case when coalesce(pref.is_visible,false) then p.avatar_path else null end,
    case when coalesce(pref.is_visible,false) then xp.total_xp else null end,
    case when coalesce(pref.is_visible,false) then award_list.items else '[]'::jsonb end
  from public.profiles p
  left join public.student_leaderboard_preferences pref on pref.learner_id = p.id
  left join lateral (
    select greatest(0,coalesce(sum(e.points),0))::bigint as total_xp
    from public.student_xp_events e where e.learner_id = p.id
  ) xp on true
  left join lateral (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'award_year',a.award_year,
          'award_rank',a.award_rank,
          'school_name',a.school_name_snapshot,
          'xp_reward',a.xp_reward,
          'access_months',a.access_months
        ) order by a.award_year desc,a.award_rank
      ),
      '[]'::jsonb
    ) as items
    from public.studyspace_annual_school_awards a
    where a.learner_id = p.id
  ) award_list on true
  where p.id = any(p_learner_ids)
    and p.id <> (select auth.uid())
    and p.role = 'learner'
    and p.account_status = 'active';
end;
$function$;

revoke all on function public.set_studyspace_leaderboard_visibility(boolean) from public, anon;
revoke all on function public.get_studyspace_friend_public_details(uuid[]) from public, anon;
grant execute on function public.set_studyspace_leaderboard_visibility(boolean) to authenticated;
grant execute on function public.get_studyspace_friend_public_details(uuid[]) to authenticated;

drop policy if exists studyspace_avatars_visible_profiles_read on storage.objects;
create policy studyspace_avatars_visible_profiles_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'studyspace-avatars'
    and exists (
      select 1
      from public.student_leaderboard_preferences pref
      join public.profiles p on p.id = pref.learner_id
      where p.id::text = (storage.foldername(name))[1]
        and p.role = 'learner'
        and p.account_status = 'active'
        and pref.is_visible = true
    )
  );

comment on table public.studyspace_annual_school_awards is 'Annual top-five XP awards per verified Eswatini school, ranked from the official XP ledger at the 19 December cutoff.';
comment on column public.studyspace_annual_school_awards.code_hash is 'Hash of the account-bound one-time QR/code token; raw tokens are returned only at issue time.';
comment on column public.studyspace_annual_school_awards.award_expires_at is 'Final redemption deadline for the award, set to 31 January in the following year.';
