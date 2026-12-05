-- Study Space Phase 1: learner badges and privacy-safe opt-in leaderboard.
-- Additive only. The leaderboard is hidden by default and uses separate
-- purpose-specific guardian consent for minors. No learner UUID or Student ID is returned.
begin;

-- Guardian approval for peer chat is a different purpose from public-facing
-- leaderboard disclosure. Store a separate, explicit guardian decision.
alter table public.guardian_verifications
  add column if not exists leaderboard_consent_given boolean not null default false,
  add column if not exists leaderboard_consent_recorded_at timestamptz;

create or replace function private.studyspace_leaderboard_eligible(p_learner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, private, pg_temp
as $function$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_learner_id
      and p.role = 'learner'
      and p.account_status = 'active'
      and p.date_of_birth is not null
      and extract(year from age(timezone('Africa/Mbabane', now())::date, p.date_of_birth)) >= 9
      and p.terms_accepted_at is not null
      and p.terms_version in ('2026-11-09-v8', '2026-11-24-v9')
      and (
        (
          p.subscription_tier is not null
          and p.subscription_expires_at is not null
          and p.subscription_expires_at > now()
        )
        or
        (
          p.subscription_tier is null
          and p.trial_started_at is not null
          and p.trial_started_at <= now()
          and p.trial_expires_at is not null
          and p.trial_expires_at > now()
        )
      )
      and (
        extract(year from age(timezone('Africa/Mbabane', now())::date, p.date_of_birth)) >= 18
        or exists (
          select 1
          from public.guardian_verifications gv
          where gv.learner_id = p.id
            and gv.consent_given = true
            and gv.approval_status = 'approved'
            and gv.verified_by is not null
            and gv.verified_at is not null
            and gv.leaderboard_consent_given = true
            and gv.leaderboard_consent_recorded_at is not null
        )
      )
  );
$function$;

revoke all on function private.studyspace_leaderboard_eligible(uuid) from public, anon, authenticated;

create table if not exists public.student_badge_definitions (
  badge_key text primary key check (badge_key ~ '^[a-z0-9_]{2,60}$'),
  display_name text not null check (char_length(btrim(display_name)) between 2 and 80),
  description text not null check (char_length(btrim(description)) between 2 and 240),
  criteria jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_badges (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles(id) on delete cascade,
  badge_key text not null references public.student_badge_definitions(badge_key) on delete restrict,
  awarded_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_badges_learner_badge_unique unique (learner_id, badge_key)
);

create index if not exists student_badges_learner_awarded_idx
  on public.student_badges(learner_id, awarded_at desc);

alter table public.student_badge_definitions enable row level security;
alter table public.student_badges enable row level security;
revoke all on public.student_badge_definitions from public, anon, authenticated;
revoke all on public.student_badges from public, anon, authenticated;
grant select on public.student_badges to authenticated;

drop policy if exists student_badges_owner_read on public.student_badges;
create policy student_badges_owner_read on public.student_badges
  for select to authenticated using (learner_id = (select auth.uid()));
drop policy if exists student_badges_monitor_read on public.student_badges;
create policy student_badges_monitor_read on public.student_badges
  for select to authenticated using ((select public.is_studyspace_admin()));

insert into public.student_badge_definitions (badge_key, display_name, description, criteria)
values
  ('first_steps', 'First Steps', 'Earn your first 10 XP.', '{"total_xp":10}'::jsonb),
  ('getting_started', 'Getting Started', 'Reach 100 total XP.', '{"total_xp":100}'::jsonb),
  ('steady_scholar', 'Steady Scholar', 'Reach 500 total XP.', '{"total_xp":500}'::jsonb),
  ('xp_centurion', 'XP Centurion', 'Reach 1,000 total XP.', '{"total_xp":1000}'::jsonb),
  ('three_day_streak', 'Three-Day Streak', 'Study on three consecutive days.', '{"current_streak":3}'::jsonb),
  ('week_of_learning', 'Week of Learning', 'Study on seven consecutive days.', '{"current_streak":7}'::jsonb),
  ('monthly_dedication', 'Monthly Dedication', 'Study on thirty consecutive days.', '{"current_streak":30}'::jsonb)
on conflict (badge_key) do update
set display_name = excluded.display_name,
    description = excluded.description,
    criteria = excluded.criteria,
    updated_at = now();

create or replace function private.evaluate_studyspace_badges(p_learner_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_total_xp bigint;
  v_current_streak integer := 0;
  v_last_day date;
  v_day date;
  v_awarded integer := 0;
begin
  if p_learner_id is null then return 0; end if;

  select greatest(0, coalesce(sum(e.points), 0))::bigint
    into v_total_xp
  from public.student_xp_events e
  where e.learner_id = p_learner_id;

  select max(a.activity_date) into v_last_day
  from public.student_daily_activity a
  where a.learner_id = p_learner_id;

  if v_last_day is not null
     and v_last_day >= timezone('Africa/Mbabane', now())::date - 1 then
    v_day := v_last_day;
    loop
      exit when not exists (
        select 1 from public.student_daily_activity a
        where a.learner_id = p_learner_id and a.activity_date = v_day
      );
      v_current_streak := v_current_streak + 1;
      v_day := v_day - 1;
      exit when v_current_streak >= 365;
    end loop;
  end if;

  insert into public.student_badges (learner_id, badge_key, metadata)
  select p_learner_id, d.badge_key,
         jsonb_build_object('evaluated_total_xp', v_total_xp, 'evaluated_streak', v_current_streak)
  from public.student_badge_definitions d
  where d.is_active
    and (
      (d.badge_key = 'first_steps' and v_total_xp >= 10)
      or (d.badge_key = 'getting_started' and v_total_xp >= 100)
      or (d.badge_key = 'steady_scholar' and v_total_xp >= 500)
      or (d.badge_key = 'xp_centurion' and v_total_xp >= 1000)
      or (d.badge_key = 'three_day_streak' and v_current_streak >= 3)
      or (d.badge_key = 'week_of_learning' and v_current_streak >= 7)
      or (d.badge_key = 'monthly_dedication' and v_current_streak >= 30)
    )
  on conflict (learner_id, badge_key) do nothing;

  get diagnostics v_awarded = row_count;
  return v_awarded;
end;
$function$;

revoke all on function private.evaluate_studyspace_badges(uuid) from public, anon, authenticated;

create or replace function public.get_studyspace_my_badges()
returns table (badge_key text, display_name text, description text, awarded_at timestamptz)
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('badge_read', 30, 60);
  perform private.evaluate_studyspace_badges(v_user);
  return query
  select b.badge_key, d.display_name, d.description, b.awarded_at
  from public.student_badges b
  join public.student_badge_definitions d on d.badge_key = b.badge_key
  where b.learner_id = v_user and d.is_active
  order by b.awarded_at desc, b.badge_key;
end;
$function$;

revoke all on function public.get_studyspace_my_badges() from public, anon;
grant execute on function public.get_studyspace_my_badges() to authenticated;

create table if not exists public.student_leaderboard_preferences (
  learner_id uuid primary key references public.profiles(id) on delete cascade,
  is_visible boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.student_leaderboard_preferences enable row level security;
revoke all on public.student_leaderboard_preferences from public, anon, authenticated;

create or replace function public.set_studyspace_leaderboard_visibility(p_is_visible boolean)
returns boolean
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  if p_is_visible is null then
    raise exception 'Choose whether your leaderboard profile is visible';
  end if;
  if p_is_visible and not private.studyspace_leaderboard_eligible(v_user) then
    raise exception 'Verified adult status or separate guardian leaderboard consent is required before joining the leaderboard';
  end if;

  insert into public.student_leaderboard_preferences (learner_id, is_visible)
  values (v_user, p_is_visible)
  on conflict (learner_id) do update
    set is_visible = excluded.is_visible, updated_at = now();

  insert into public.audit_events (actor_id, event_type, target_type, target_id, details)
  values (v_user, 'learner_leaderboard_visibility_changed', 'profile', v_user::text,
          jsonb_build_object('is_visible', p_is_visible));
  return p_is_visible;
end;
$function$;

revoke all on function public.set_studyspace_leaderboard_visibility(boolean) from public, anon;
grant execute on function public.set_studyspace_leaderboard_visibility(boolean) to authenticated;

create or replace function public.get_studyspace_leaderboard()
returns table (rank integer, display_name text, institution text, total_xp bigint, level integer)
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  if not private.studyspace_leaderboard_eligible(v_user) then
    raise exception 'Verified adult status or separate guardian leaderboard consent is required to view the learner leaderboard';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('leaderboard_read', 10, 60);

  return query
  with totals as (
    select p.id,
           coalesce(nullif(btrim(p.preferred_name), ''), nullif(btrim(p.full_name), ''), 'Learner') as safe_name,
           coalesce(nullif(btrim(p.institution), ''), 'School not provided') as safe_institution,
           greatest(0, coalesce(sum(e.points), 0))::bigint as xp
    from public.profiles p
    join public.student_leaderboard_preferences pref
      on pref.learner_id = p.id and pref.is_visible = true
    left join public.student_xp_events e on e.learner_id = p.id
    where p.role = 'learner'
      and p.account_status = 'active'
      and private.studyspace_leaderboard_eligible(p.id)
    group by p.id, p.preferred_name, p.full_name, p.institution
  ),
  ranked as (
    select row_number() over (order by t.xp desc, t.safe_name asc, t.id) as position,
           t.safe_name, t.safe_institution, t.xp
    from totals t
  )
  select r.position::integer,
         r.safe_name,
         r.safe_institution,
         r.xp,
         (floor(sqrt(r.xp::numeric / 100))::integer + 1)
  from ranked r
  order by r.position
  limit 100;
end;
$function$;

revoke all on function public.get_studyspace_leaderboard() from public, anon;
grant execute on function public.get_studyspace_leaderboard() to authenticated;

commit;

-- Rollback:
-- drop function if exists public.get_studyspace_leaderboard();
-- drop function if exists public.set_studyspace_leaderboard_visibility(boolean);
-- drop function if exists public.get_studyspace_my_badges();
-- drop function if exists private.evaluate_studyspace_badges(uuid);
-- drop table if exists public.student_leaderboard_preferences;
-- drop table if exists public.student_badges;
-- drop table if exists public.student_badge_definitions;
