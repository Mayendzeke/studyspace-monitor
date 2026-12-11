\set ON_ERROR_STOP on
-- Synthetic PostgreSQL 16 fixture only. Eligibility helpers below are deterministic
-- test doubles; production helper bodies and the full Supabase schema are not loaded.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create schema private;

create table public.profiles (
  id uuid primary key,
  role text not null,
  account_status text not null,
  date_of_birth date,
  preferred_name text,
  full_name text,
  student_id text,
  institution text,
  institution_type text,
  education_level text,
  grade text,
  curriculum text,
  country text,
  avatar_path text
);
create table public.student_connections (
  id uuid primary key,
  requester_id uuid not null,
  addressee_id uuid not null,
  created_at timestamptz not null default now(),
  pair_high uuid not null,
  pair_low uuid not null,
  status text not null,
  updated_at timestamptz not null default now()
);
create table public.guardian_verifications (
  learner_id uuid not null references public.profiles(id),
  approval_status text not null,
  consent_given boolean not null,
  verified_at timestamptz
);
create table public.student_leaderboard_preferences (
  learner_id uuid primary key references public.profiles(id),
  is_visible boolean not null default false,
  updated_at timestamptz not null default now()
);
create table public.student_xp_events (learner_id uuid not null, points integer not null);
create table public.studyspace_annual_school_awards (
  learner_id uuid not null,
  award_year integer not null,
  award_rank integer not null,
  school_name_snapshot text,
  xp_reward integer,
  access_months integer
);
create table private.learner_test_eligibility (
  learner_id uuid primary key,
  active boolean not null,
  peer_eligible boolean not null,
  leaderboard_eligible boolean not null
);

create function auth.uid() returns uuid
language sql stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create function public.is_active_studyspace_learner() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'learner' and p.account_status = 'active'
  )
$$;

create function private.studyspace_peer_chat_eligible(p_learner uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select e.peer_eligible from private.learner_test_eligibility e where e.learner_id = p_learner), false)
$$;

create function private.studyspace_leaderboard_eligible(p_learner uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select e.leaderboard_eligible from private.learner_test_eligibility e where e.learner_id = p_learner), false)
$$;

grant usage on schema public, auth, private to authenticated, service_role;
grant execute on function auth.uid() to authenticated, service_role;
grant execute on function public.is_active_studyspace_learner() to authenticated, service_role;
grant execute on function private.studyspace_peer_chat_eligible(uuid) to authenticated, service_role;
grant execute on function private.studyspace_leaderboard_eligible(uuid) to authenticated, service_role;

grant select, insert, update on public.student_connections to authenticated;
grant update (id, requester_id, addressee_id, created_at, pair_high, pair_low, status, updated_at)
  on public.student_connections to authenticated;
grant select on public.profiles, public.student_leaderboard_preferences,
  public.student_xp_events, public.studyspace_annual_school_awards to authenticated;
grant insert, update, select on public.student_leaderboard_preferences to authenticated;

alter table public.student_connections enable row level security;
create policy student_connections_select_test on public.student_connections
  for select to authenticated using (true);
create policy student_connections_recipient_respond on public.student_connections
  for update to authenticated
  using (addressee_id = (select auth.uid()) and status = 'pending')
  with check (addressee_id = (select auth.uid()) and status in ('accepted','rejected'));

insert into public.profiles
(id, role, account_status, date_of_birth, preferred_name, full_name, student_id, institution, institution_type, education_level, grade, curriculum, country)
values
('00000000-0000-4000-8000-000000000001','learner','active','1990-01-01','Adult A','Adult A','SS001','School A','school','secondary','Form 4','Eswatini','Eswatini'),
('00000000-0000-4000-8000-000000000002','learner','active','2010-01-01','Minor B','Minor B','SS002','School B','school','primary','Grade 6','Eswatini','Eswatini'),
('00000000-0000-4000-8000-000000000003','learner','active','2020-01-01','Child C','Child C','SS003','School C','school','primary','Grade 1','Eswatini','Eswatini'),
('00000000-0000-4000-8000-000000000004','learner','active','1992-01-01','Adult D','Adult D','SS004','School D','school','secondary','Form 5','Eswatini','Eswatini'),
('00000000-0000-4000-8000-000000000005','learner','active','2011-01-01','Minor E','Minor E','SS005','School E','school','secondary','Form 2','Eswatini','Eswatini'),
('00000000-0000-4000-8000-000000000007','learner','active',null,'No DOB','No DOB','SS007','School G','school','secondary','Form 3','Eswatini','Eswatini'),
('00000000-0000-4000-8000-000000000008','learner','active','2011-01-01','Unconsented Minor','Unconsented Minor','SS008','School H','school','secondary','Form 2','Eswatini','Eswatini');
insert into public.profiles
(id, role, account_status, date_of_birth, preferred_name, full_name, student_id, institution, institution_type, education_level, grade, curriculum, country)
values
('00000000-0000-4000-8000-000000000006','learner','active',(timezone('Africa/Mbabane', now())::date - interval '9 years')::date,'Exactly Nine','Exactly Nine','SS006','School F','school','primary','Grade 4','Eswatini','Eswatini');

insert into public.guardian_verifications(learner_id,approval_status,consent_given,verified_at) values
('00000000-0000-4000-8000-000000000002','approved',true,now()),
('00000000-0000-4000-8000-000000000003','approved',true,now()),
('00000000-0000-4000-8000-000000000005','approved',true,now()),
('00000000-0000-4000-8000-000000000006','approved',true,now());

insert into private.learner_test_eligibility values
('00000000-0000-4000-8000-000000000001',true,true,true),
('00000000-0000-4000-8000-000000000002',true,true,false),
('00000000-0000-4000-8000-000000000003',true,true,true),
('00000000-0000-4000-8000-000000000004',true,true,true),
-- Deterministic fixture flag represents verified guardian approval + separate leaderboard consent.
('00000000-0000-4000-8000-000000000005',true,true,true),\n('00000000-0000-4000-8000-000000000006',true,true,false),\n('00000000-0000-4000-8000-000000000007',true,true,true),\n('00000000-0000-4000-8000-000000000008',true,true,false);

insert into public.student_connections
(id, requester_id, addressee_id, pair_high, pair_low, status)
values
('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000001','pending'),
('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000002','pending');

insert into public.student_leaderboard_preferences(learner_id,is_visible) values
('00000000-0000-4000-8000-000000000001',true),
('00000000-0000-4000-8000-000000000002',false),
('00000000-0000-4000-8000-000000000004',true);
insert into public.student_xp_events values
('00000000-0000-4000-8000-000000000001',100),
('00000000-0000-4000-8000-000000000004',75);
insert into public.studyspace_annual_school_awards values
('00000000-0000-4000-8000-000000000004',2026,1,'School D',50,1);
