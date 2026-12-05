-- Disposable PostgreSQL fixtures for gamification migration smoke tests.
create extension if not exists pgcrypto;
create role anon nologin;
create role authenticated nologin;
create schema auth;
create schema private;

create or replace function auth.uid()
returns uuid
language sql stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create table public.profiles (
  id uuid primary key,
  role text not null,
  account_status text not null,
  preferred_name text,
  full_name text,
  institution text,
  date_of_birth date
);

create table public.student_xp_events (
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

create table public.student_daily_activity (
  learner_id uuid not null references public.profiles(id) on delete cascade,
  activity_date date not null,
  study_minutes integer not null default 0,
  completed_sessions integer not null default 0,
  completed_assessments integer not null default 0,
  flashcards_reviewed integer not null default 0,
  last_activity_at timestamptz not null default now(),
  primary key (learner_id, activity_date)
);

create table public.student_referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referred_id uuid not null references public.profiles(id) on delete cascade,
  referral_code text not null default 'TEST',
  status text not null default 'pending'
);

create table public.guardian_verifications (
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

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null,
  target_type text not null,
  target_id text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.is_studyspace_admin()
returns boolean language sql stable as $$ select false $$;

create or replace function public.is_active_studyspace_learner()
returns boolean language sql stable security definer set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'learner' and p.account_status = 'active'
  )
$$;

create or replace function public.studyspace_peer_chat_eligible(p_learner_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_learner_id
      and p.role = 'learner'
      and p.account_status = 'active'
      and (
        p.date_of_birth <= timezone('Africa/Mbabane', now())::date - interval '18 years'
        or exists (select 1 from public.test_guardian_consents g where g.learner_id = p.id)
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
