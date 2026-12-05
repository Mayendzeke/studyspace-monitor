-- Disposable PostgreSQL fixtures for gamification migration smoke tests.
create extension if not exists pgcrypto;
do $roles$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then execute 'create role anon nologin'; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then execute 'create role authenticated nologin'; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then execute 'create role service_role nologin bypassrls'; end if;
end;
$roles$;
create schema if not exists auth;
create schema if not exists private;

do $auth_uid$
begin
  if to_regprocedure('auth.uid()') is null then
    execute $create$
      create function auth.uid()
      returns uuid language sql stable
      as $function$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $function$
    $create$;
  end if;
end;
$auth_uid$;



create table if not exists public.profiles (
  id uuid primary key,
  role text not null,
  account_status text not null,
  preferred_name text,
  full_name text,
  institution text,
  date_of_birth date,
  terms_accepted_at timestamptz,
  terms_version text,
  subscription_tier text,
  subscription_expires_at timestamptz,
  trial_started_at timestamptz,
  trial_expires_at timestamptz
);

create table if not exists public.student_xp_events (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles(id) on delete cascade,
  event_key text not null,
  event_type text not null constraint student_xp_events_event_type_check check (
    event_type = any (array[
      'profile_completed','assessment_completed','assessment_passed','study_session_completed',
      'flashcard_review','task_completed','referral_qualified','streak_milestone',
      'admin_adjustment','daily_login'
    ]::text[])
  ),
  points integer not null check (points between -1000 and 1000 and points <> 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint student_xp_events_learner_event_unique unique (learner_id, event_key)
);
create index student_xp_events_learner_timeline_idx on public.student_xp_events(learner_id, created_at desc);

create table if not exists public.student_daily_activity (
  learner_id uuid not null references public.profiles(id) on delete cascade,
  activity_date date not null,
  study_minutes integer not null default 0,
  completed_sessions integer not null default 0,
  completed_assessments integer not null default 0,
  flashcards_reviewed integer not null default 0,
  last_activity_at timestamptz not null default now(),
  primary key (learner_id, activity_date)
);

create table if not exists public.student_referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referred_id uuid not null references public.profiles(id) on delete cascade,
  referral_code text not null default 'TEST',
  status text not null default 'pending'
);

create table if not exists public.guardian_verifications (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null unique references public.profiles(id) on delete cascade,
  consent_given boolean not null default false,
  approval_status text not null default 'pending',
  verification_source text not null default 'guardian_link',
  verified_by uuid,
  verified_at timestamptz,
  leaderboard_consent_given boolean not null default false,
  leaderboard_consent_recorded_at timestamptz
);

create table if not exists public.guardian_verification_invites (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null unique references public.profiles(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  redeemed_at timestamptz,
  revoked_at timestamptz
);

alter table public.guardian_verifications enable row level security;
revoke all on public.guardian_verifications from public, anon, authenticated;
grant all on public.guardian_verifications to service_role;
alter table public.guardian_verification_invites enable row level security;
revoke all on public.guardian_verification_invites from public, anon, authenticated;
grant all on public.guardian_verification_invites to service_role;

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null,
  target_type text not null,
  target_id text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.submit_studyspace_guardian_link_consent(
  p_token_hash text, p_guardian_full_name text, p_relationship text,
  p_relationship_details text, p_guardian_phone text, p_guardian_consent boolean,
  p_terms_version text, p_testimonial_marketing_consent boolean
)
returns boolean language plpgsql security definer set search_path = public, pg_temp
as $fixture$
declare v_learner uuid;
begin
  select learner_id into v_learner from public.guardian_verification_invites
  where token_hash=p_token_hash and redeemed_at is null and revoked_at is null and expires_at>now()
  for update;
  if v_learner is null then raise exception 'Invalid test guardian invite'; end if;
  insert into public.guardian_verifications(learner_id,consent_given,approval_status,verification_source)
  values(v_learner,coalesce(p_guardian_consent,false),'pending','guardian_link');
  update public.guardian_verification_invites set redeemed_at=now() where token_hash=p_token_hash;
  return true;
end;
$fixture$;

create or replace function public.activate_studyspace_minor_learner(
  p_learner_id uuid, p_guardian_full_name text, p_relationship text,
  p_relationship_details text, p_guardian_phone text, p_guardian_consent boolean,
  p_terms_version text, p_verified_by uuid, p_testimonial_marketing_consent boolean
)
returns boolean language plpgsql security definer set search_path = public, pg_temp
as $fixture$
begin
  insert into public.guardian_verifications(
    learner_id,consent_given,approval_status,verification_source,verified_by,verified_at
  ) values(p_learner_id,coalesce(p_guardian_consent,false),'approved','in_person',p_verified_by,now())
  on conflict(learner_id) do update set
    consent_given=excluded.consent_given,approval_status='approved',
    verification_source='in_person',verified_by=excluded.verified_by,verified_at=excluded.verified_at;
  return true;
end;
$fixture$;

create or replace function public.is_studyspace_admin()
returns boolean language sql stable as $$ select false $$;

create or replace function public.is_active_studyspace_learner()
returns boolean language sql stable security definer set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'learner'
      and p.account_status = 'active'
      and p.date_of_birth is not null
      and extract(year from age((now() at time zone 'Africa/Mbabane')::date, p.date_of_birth)) >= 9
      and p.terms_accepted_at is not null
      and p.terms_version in ('2026-11-09-v8', '2026-11-24-v9')
      and (
        (p.subscription_tier is not null and p.subscription_expires_at is not null and p.subscription_expires_at > now())
        or
        (p.subscription_tier is null and p.trial_started_at is not null and p.trial_started_at <= now()
          and p.trial_expires_at is not null and p.trial_expires_at > now())
      )
  )
$$;


create or replace function private.record_studyspace_daily_activity(
  p_learner_id uuid,
  p_activity_date date,
  p_study_minutes integer default 0,
  p_completed_sessions integer default 0,
  p_completed_assessments integer default 0,
  p_flashcards_reviewed integer default 0
)
returns void language plpgsql security definer set search_path = public, private, pg_temp
as $$
begin
  insert into public.student_daily_activity (
    learner_id, activity_date, study_minutes, completed_sessions,
    completed_assessments, flashcards_reviewed, last_activity_at
  ) values (
    p_learner_id, p_activity_date, greatest(0, coalesce(p_study_minutes,0)),
    greatest(0, coalesce(p_completed_sessions,0)), greatest(0, coalesce(p_completed_assessments,0)),
    greatest(0, coalesce(p_flashcards_reviewed,0)), now()
  )
  on conflict (learner_id, activity_date) do update set
    study_minutes = public.student_daily_activity.study_minutes + excluded.study_minutes,
    completed_sessions = public.student_daily_activity.completed_sessions + excluded.completed_sessions,
    completed_assessments = public.student_daily_activity.completed_assessments + excluded.completed_assessments,
    flashcards_reviewed = public.student_daily_activity.flashcards_reviewed + excluded.flashcards_reviewed,
    last_activity_at = now();
end;
$$;
;
  end if;
end;
$auth_uid$;

create table if not exists public.profiles (
  id uuid primary key,
  role text not null,
  account_status text not null,
  preferred_name text,
  full_name text,
  institution text,
  date_of_birth date,
  terms_accepted_at timestamptz,
  terms_version text,
  subscription_tier text,
  subscription_expires_at timestamptz,
  trial_started_at timestamptz,
  trial_expires_at timestamptz
);

create table if not exists public.student_xp_events (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles(id) on delete cascade,
  event_key text not null,
  event_type text not null constraint student_xp_events_event_type_check check (
    event_type = any (array[
      'profile_completed','assessment_completed','assessment_passed','study_session_completed',
      'flashcard_review','task_completed','referral_qualified','streak_milestone',
      'admin_adjustment','daily_login'
    ]::text[])
  ),
  points integer not null check (points between -1000 and 1000 and points <> 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint student_xp_events_learner_event_unique unique (learner_id, event_key)
);
create index student_xp_events_learner_timeline_idx on public.student_xp_events(learner_id, created_at desc);

create table if not exists public.student_daily_activity (
  learner_id uuid not null references public.profiles(id) on delete cascade,
  activity_date date not null,
  study_minutes integer not null default 0,
  completed_sessions integer not null default 0,
  completed_assessments integer not null default 0,
  flashcards_reviewed integer not null default 0,
  last_activity_at timestamptz not null default now(),
  primary key (learner_id, activity_date)
);

create table if not exists public.student_referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referred_id uuid not null references public.profiles(id) on delete cascade,
  referral_code text not null default 'TEST',
  status text not null default 'pending'
);

create table if not exists public.guardian_verifications (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null unique references public.profiles(id) on delete cascade,
  consent_given boolean not null default false,
  approval_status text not null default 'pending',
  verification_source text not null default 'guardian_link',
  verified_by uuid,
  verified_at timestamptz,
  leaderboard_consent_given boolean not null default false,
  leaderboard_consent_recorded_at timestamptz
);

create table if not exists public.guardian_verification_invites (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null unique references public.profiles(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  redeemed_at timestamptz,
  revoked_at timestamptz
);

alter table public.guardian_verifications enable row level security;
revoke all on public.guardian_verifications from public, anon, authenticated;
grant all on public.guardian_verifications to service_role;
alter table public.guardian_verification_invites enable row level security;
revoke all on public.guardian_verification_invites from public, anon, authenticated;
grant all on public.guardian_verification_invites to service_role;

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null,
  target_type text not null,
  target_id text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.submit_studyspace_guardian_link_consent(
  p_token_hash text, p_guardian_full_name text, p_relationship text,
  p_relationship_details text, p_guardian_phone text, p_guardian_consent boolean,
  p_terms_version text, p_testimonial_marketing_consent boolean
)
returns boolean language plpgsql security definer set search_path = public, pg_temp
as $fixture$
declare v_learner uuid;
begin
  select learner_id into v_learner from public.guardian_verification_invites
  where token_hash=p_token_hash and redeemed_at is null and revoked_at is null and expires_at>now()
  for update;
  if v_learner is null then raise exception 'Invalid test guardian invite'; end if;
  insert into public.guardian_verifications(learner_id,consent_given,approval_status,verification_source)
  values(v_learner,coalesce(p_guardian_consent,false),'pending','guardian_link');
  update public.guardian_verification_invites set redeemed_at=now() where token_hash=p_token_hash;
  return true;
end;
$fixture$;

create or replace function public.activate_studyspace_minor_learner(
  p_learner_id uuid, p_guardian_full_name text, p_relationship text,
  p_relationship_details text, p_guardian_phone text, p_guardian_consent boolean,
  p_terms_version text, p_verified_by uuid, p_testimonial_marketing_consent boolean
)
returns boolean language plpgsql security definer set search_path = public, pg_temp
as $fixture$
begin
  insert into public.guardian_verifications(
    learner_id,consent_given,approval_status,verification_source,verified_by,verified_at
  ) values(p_learner_id,coalesce(p_guardian_consent,false),'approved','in_person',p_verified_by,now())
  on conflict(learner_id) do update set
    consent_given=excluded.consent_given,approval_status='approved',
    verification_source='in_person',verified_by=excluded.verified_by,verified_at=excluded.verified_at;
  return true;
end;
$fixture$;

create or replace function public.is_studyspace_admin()
returns boolean language sql stable as $$ select false $$;

create or replace function public.is_active_studyspace_learner()
returns boolean language sql stable security definer set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'learner'
      and p.account_status = 'active'
      and p.date_of_birth is not null
      and extract(year from age((now() at time zone 'Africa/Mbabane')::date, p.date_of_birth)) >= 9
      and p.terms_accepted_at is not null
      and p.terms_version in ('2026-11-09-v8', '2026-11-24-v9')
      and (
        (p.subscription_tier is not null and p.subscription_expires_at is not null and p.subscription_expires_at > now())
        or
        (p.subscription_tier is null and p.trial_started_at is not null and p.trial_started_at <= now()
          and p.trial_expires_at is not null and p.trial_expires_at > now())
      )
  )
$$;


create or replace function private.record_studyspace_daily_activity(
  p_learner_id uuid,
  p_activity_date date,
  p_study_minutes integer default 0,
  p_completed_sessions integer default 0,
  p_completed_assessments integer default 0,
  p_flashcards_reviewed integer default 0
)
returns void language plpgsql security definer set search_path = public, private, pg_temp
as $$
begin
  insert into public.student_daily_activity (
    learner_id, activity_date, study_minutes, completed_sessions,
    completed_assessments, flashcards_reviewed, last_activity_at
  ) values (
    p_learner_id, p_activity_date, greatest(0, coalesce(p_study_minutes,0)),
    greatest(0, coalesce(p_completed_sessions,0)), greatest(0, coalesce(p_completed_assessments,0)),
    greatest(0, coalesce(p_flashcards_reviewed,0)), now()
  )
  on conflict (learner_id, activity_date) do update set
    study_minutes = public.student_daily_activity.study_minutes + excluded.study_minutes,
    completed_sessions = public.student_daily_activity.completed_sessions + excluded.completed_sessions,
    completed_assessments = public.student_daily_activity.completed_assessments + excluded.completed_assessments,
    flashcards_reviewed = public.student_daily_activity.flashcards_reviewed + excluded.flashcards_reviewed,
    last_activity_at = now();
end;
$$;
