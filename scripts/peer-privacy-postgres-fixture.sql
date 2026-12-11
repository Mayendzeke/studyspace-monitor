\set ON_ERROR_STOP on
-- Synthetic PostgreSQL 16 fixture only. Eligibility helpers below are deterministic
-- test doubles; production helper bodies and the full Supabase schema are not loaded.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create schema private;
create schema storage;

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
  pair_low uuid generated always as (least(requester_id, addressee_id)) stored not null,
  pair_high uuid generated always as (greatest(requester_id, addressee_id)) stored not null,
  status text not null,
  updated_at timestamptz not null default now()
);
create table public.guardian_verifications (
  learner_id uuid not null references public.profiles(id),
  approval_status text not null,
  consent_given boolean not null,
  verified_at timestamptz
);
create unique index student_connections_unique_pair on public.student_connections(pair_low,pair_high);
create table public.direct_messages (
  id uuid primary key,
  sender_id uuid not null,
  recipient_id uuid not null,
  attachment_path text
);
create table public.studyspace_group_messages (
  id uuid primary key,
  group_id uuid not null,
  sender_id uuid not null,
  attachment_path text
);
create table public.studyspace_group_members (
  group_id uuid not null,
  learner_id uuid not null,
  membership_status text not null
);
create table public.studyspace_user_presence (
  user_id uuid primary key,
  last_seen_at timestamptz
);
create table public.studyspace_group_message_receipts (
  message_id uuid not null,
  learner_id uuid not null,
  delivered_at timestamptz,
  read_at timestamptz
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null,
  name text not null
);
create table public.studyspace_notifications (
  id uuid primary key,
  user_id uuid not null,
  category text not null,
  title text not null,
  body text not null default '',
  action_page text not null default 'Friends',
  entity_id uuid,
  event_key text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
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

create function public.can_message_studyspace_user(p_other uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_other is not null
    and p_other <> (select auth.uid())
    and (select public.is_active_studyspace_learner())
    and (select private.studyspace_peer_chat_eligible((select auth.uid())))
    and (select private.studyspace_peer_chat_eligible(p_other))
$$;

create function public.is_studyspace_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select false $$;

create function public.is_studyspace_group_member(p_group_id uuid, p_user_id uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = ''
as $$
  select (p_user_id = (select auth.uid()) or public.is_studyspace_admin())
    and exists (
      select 1 from public.studyspace_group_members gm
      where gm.group_id = p_group_id
        and gm.learner_id = p_user_id
        and gm.membership_status = 'active'
    )
$$;

create function public.studyspace_group_peer_eligible(p_user_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_user_id = (select auth.uid())
    and private.studyspace_peer_chat_eligible(p_user_id)
$$;

create function public.get_studyspace_group_members(p_group_id uuid)
returns table(user_id uuid, display_name text, grade text, last_seen_at timestamptz)
language plpgsql stable security definer set search_path = 'public', 'pg_temp'
as $$
begin
  if not public.is_studyspace_admin()
    and not public.is_studyspace_group_member(p_group_id,(select auth.uid())) then
    raise exception 'You are not a member of this group';
  end if;
  return query
  select p.id,
    coalesce(nullif(btrim(p.preferred_name),''),nullif(btrim(p.full_name),''),'Student'),
    coalesce(p.grade,''),
    up.last_seen_at
  from public.studyspace_group_members gm
  join public.profiles p on p.id=gm.learner_id
  left join public.studyspace_user_presence up on up.user_id=p.id
  where gm.group_id=p_group_id and gm.membership_status='active'
  order by p.preferred_name,p.full_name;
end;
$$;

create function private.studyspace_leaderboard_eligible(p_learner uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select e.leaderboard_eligible from private.learner_test_eligibility e where e.learner_id = p_learner), false)
$$;

grant usage on schema public, auth, private, storage to authenticated, service_role;
grant execute on function auth.uid() to authenticated, service_role;
grant execute on function public.is_active_studyspace_learner() to authenticated, service_role;
grant execute on function private.studyspace_peer_chat_eligible(uuid) to authenticated, service_role;
grant execute on function private.studyspace_leaderboard_eligible(uuid) to authenticated, service_role;
grant execute on function public.can_message_studyspace_user(uuid) to authenticated, service_role;
grant execute on function public.is_studyspace_admin() to authenticated, service_role;
grant execute on function public.is_studyspace_group_member(uuid,uuid) to authenticated, service_role;
grant execute on function public.studyspace_group_peer_eligible(uuid) to authenticated, service_role;
grant execute on function public.get_studyspace_group_members(uuid) to authenticated, service_role;

grant select, insert, update on public.student_connections to authenticated;
grant update (id, requester_id, addressee_id, created_at, status, updated_at)
  on public.student_connections to authenticated;
grant select on public.profiles, public.student_leaderboard_preferences,
  public.student_xp_events, public.studyspace_annual_school_awards to authenticated;
grant insert, update, select on public.student_leaderboard_preferences to authenticated;
grant select on public.direct_messages, public.studyspace_group_messages, public.studyspace_group_members, public.studyspace_group_message_receipts, public.studyspace_user_presence to authenticated;
grant insert, update on public.studyspace_group_message_receipts to authenticated;
grant select on storage.objects to authenticated;
grant select, update on public.studyspace_notifications to authenticated;
grant update on public.studyspace_notifications to authenticated;

alter table public.student_connections enable row level security;
alter table storage.objects enable row level security;
alter table public.studyspace_notifications enable row level security;
alter table public.studyspace_group_members enable row level security;
alter table public.studyspace_group_message_receipts enable row level security;
alter table public.studyspace_user_presence enable row level security;
create policy direct_message_attachments_participant_read on storage.objects
  for select to authenticated using (
    bucket_id = 'studyspace-direct-messages'
    and (
      split_part(name, '/', 1) = (select auth.uid())::text
      or exists (
        select 1 from public.direct_messages m
        where m.attachment_path = objects.name
          and ((m.sender_id = (select auth.uid())) or (m.recipient_id = (select auth.uid())))
      )
    )
  );
create policy studyspace_group_attachment_read on storage.objects
  for select to authenticated using (
    bucket_id = 'studyspace-direct-messages'
    and exists (
      select 1 from public.studyspace_group_messages gm
      where gm.attachment_path = objects.name
        and (public.is_studyspace_admin() or public.is_studyspace_group_member(gm.group_id,(select auth.uid())))
    )
  );
create policy studyspace_group_members_view on public.studyspace_group_members
  for select to authenticated
  using (
    learner_id = (select auth.uid())
    or public.is_studyspace_admin()
    or public.is_studyspace_group_member(group_id,(select auth.uid()))
  );
create policy studyspace_group_receipts_update on public.studyspace_group_message_receipts
  for update to authenticated using (learner_id=(select auth.uid()))
  with check (learner_id=(select auth.uid()));
create policy studyspace_group_receipts_view on public.studyspace_group_message_receipts
  for select to authenticated using (
    learner_id=(select auth.uid())
    or public.is_studyspace_admin()
    or exists (
      select 1 from public.studyspace_group_messages gm
      where gm.id=studyspace_group_message_receipts.message_id
        and gm.sender_id=(select auth.uid())
    )
  );
create policy studyspace_group_receipts_write on public.studyspace_group_message_receipts
  for insert to authenticated with check (
    learner_id=(select auth.uid())
    and exists (
      select 1 from public.studyspace_group_messages gm
      where gm.id=studyspace_group_message_receipts.message_id
        and gm.sender_id<>(select auth.uid())
        and public.is_studyspace_group_member(gm.group_id,(select auth.uid()))
    )
  );

create policy studyspace_user_presence_read on public.studyspace_user_presence
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_studyspace_admin()
    or public.can_message_studyspace_user(user_id)
    or exists (
      select 1
      from public.studyspace_group_members mine
      join public.studyspace_group_members theirs on theirs.group_id=mine.group_id
      where mine.learner_id=(select auth.uid())
        and mine.membership_status='active'
        and theirs.learner_id=studyspace_user_presence.user_id
        and theirs.membership_status='active'
    )
  );

create policy studyspace_notifications_read_own on public.studyspace_notifications
  for select to authenticated
  using (user_id = (select auth.uid()) and public.is_active_studyspace_learner());

create policy studyspace_notifications_mark_own on public.studyspace_notifications
  for update to authenticated
  using (user_id = (select auth.uid()) and public.is_active_studyspace_learner())
  with check (user_id = (select auth.uid()) and public.is_active_studyspace_learner());

create policy student_connections_select_test on public.student_connections
  for select to authenticated using (true);
create policy student_connections_learner_invite on public.student_connections
  for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and status = 'pending'
    and (select public.is_active_studyspace_learner())
    and (select private.studyspace_peer_chat_eligible((select auth.uid())))
    and (select private.studyspace_peer_chat_eligible(addressee_id))
    and exists (
      select 1 from public.profiles p
      where p.id = student_connections.addressee_id
        and p.role = 'learner' and p.account_status = 'active'
    )
  );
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
('00000000-0000-4000-8000-000000000005',true,true,true),
('00000000-0000-4000-8000-000000000006',true,true,false),
('00000000-0000-4000-8000-000000000007',true,true,true),
('00000000-0000-4000-8000-000000000008',true,true,false);

insert into public.studyspace_group_members(group_id,learner_id,membership_status) values
('40000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','active'),
('40000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','active'),
('40000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','active');
insert into public.studyspace_user_presence(user_id,last_seen_at) values
('00000000-0000-4000-8000-000000000001',now()),
('00000000-0000-4000-8000-000000000002',now()),
('00000000-0000-4000-8000-000000000003',now());
insert into public.studyspace_group_message_receipts(message_id,learner_id) values
('30000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002'),
('30000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003');

insert into public.direct_messages(id,sender_id,recipient_id,attachment_path) values
('20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','adult1/dm-eligible.pdf'),
('20000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','adult1/dm-under9.pdf');
insert into public.studyspace_group_messages(id,group_id,sender_id,attachment_path) values
('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','groups/group1/adult1.pdf'),
('30000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','groups/group1/child.pdf');
insert into storage.objects(bucket_id,name) values
('studyspace-direct-messages','adult1/dm-eligible.pdf'),
('studyspace-direct-messages','adult1/dm-under9.pdf'),
('studyspace-direct-messages','groups/group1/adult1.pdf'),
('studyspace-direct-messages','groups/group1/child.pdf'),
('studyspace-direct-messages','00000000-0000-4000-8000-000000000001/orphaned-own-upload.pdf');
insert into public.studyspace_notifications(id,user_id,category,title,body,action_page,event_key) values
('50000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','friend_request','A real notification','Original body','Friends','friend-request:fixture:adult1');

insert into public.student_connections
(id, requester_id, addressee_id, status)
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
