-- MΛIN Monitor: permission-driven enterprise access foundation.
-- Existing Study Space administrator authentication remains valid during migration.
-- The sole active administrator is promoted to Founder only when exactly one exists.

create table if not exists public.main_roles (
  id uuid primary key default gen_random_uuid(),
  role_key text not null unique,
  display_name text not null,
  department text not null,
  description text not null default '',
  is_system_role boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.main_permissions (
  id uuid primary key default gen_random_uuid(),
  permission_key text not null unique,
  module text not null,
  action text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  constraint main_permissions_key_format check (permission_key ~ '^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$')
);

create table if not exists public.main_role_permissions (
  role_id uuid not null references public.main_roles(id) on delete cascade,
  permission_id uuid not null references public.main_permissions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (role_id, permission_id)
);

create table if not exists public.main_user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id uuid not null references public.main_roles(id) on delete restrict,
  assigned_by uuid references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now(),
  expires_at timestamptz,
  primary key (user_id, role_id),
  constraint main_user_roles_not_self_assigned check (assigned_by is null or assigned_by <> user_id)
);

create index if not exists idx_main_user_roles_user on public.main_user_roles(user_id);
create index if not exists idx_main_user_roles_role on public.main_user_roles(role_id);
create index if not exists idx_main_role_permissions_permission on public.main_role_permissions(permission_id);

insert into public.main_roles (role_key, display_name, department, description) values
 ('founder_ceo','Founder / CEO','Executive','Full platform authority across all MΛIN workspaces.'),
 ('coo','Chief Operating Officer','Executive','Operations, schools, users and business analytics.'),
 ('cto','Chief Technology Officer','Technology','Infrastructure, engineering, AI systems and deployments.'),
 ('security_officer','Security Officer','Security','Security operations, audit, threat response and device trust.'),
 ('devops','DevOps','Technology','Infrastructure, deployments, telemetry and recovery operations.'),
 ('support','Support','Customer Support','Learner and school support, account assistance and tickets.'),
 ('finance','Finance','Finance','Revenue, payments, invoices, payroll and expenses.'),
 ('hr','Human Resources','People','Employee records, recruitment and workforce administration.'),
 ('data_analytics','Data Analytics','Analytics','Business intelligence, reporting and operational KPIs.'),
 ('ai_engineer','AI Engineer','AI','AI models, prompts, embeddings, usage and health.'),
 ('school_success','School Success','Education','School onboarding, learner and tutor success.'),
 ('content_team','Content Team','Academic','Courses, assessments and learning material workflows.'),
 ('marketing','Marketing','Growth','Campaigns, acquisition and growth analytics.'),
 ('sales','Sales','Commercial','Customers, subscriptions and sales pipeline.'),
 ('compliance','Compliance','Governance','Policies, audit, data retention and compliance oversight.')
on conflict (role_key) do update set
 display_name = excluded.display_name,
 department = excluded.department,
 description = excluded.description;

insert into public.main_permissions (permission_key,module,action,description) values
 ('monitor.access','monitor','access','Open MΛIN Monitor.'),
 ('command_center.view','command_center','view','View the command center dashboard.'),
 ('operations.view','operations','view','View operational workspaces.'),
 ('operations.manage','operations','manage','Manage operational workflows.'),
 ('security.view','security','view','View security operations and events.'),
 ('security.manage','security','manage','Manage security controls and incident response.'),
 ('infrastructure.view','infrastructure','view','View infrastructure resources.'),
 ('infrastructure.manage','infrastructure','manage','Manage infrastructure resources.'),
 ('telemetry.view','telemetry','view','View application and server telemetry.'),
 ('deployments.view','deployments','view','View deployment status and history.'),
 ('deployments.manage','deployments','manage','Manage approved deployments.'),
 ('ai.view','ai','view','View AI health and analytics.'),
 ('ai.manage','ai','manage','Manage AI models, prompts and configurations.'),
 ('schools.view','schools','view','View schools and onboarding.'),
 ('schools.manage','schools','manage','Manage school records and onboarding.'),
 ('users.view','users','view','View staff and user accounts.'),
 ('users.manage','users','manage','Manage user accounts and access workflows.'),
 ('learners.view','learners','view','View learner records.'),
 ('learners.manage','learners','manage','Manage learner records and support actions.'),
 ('tutors.view','tutors','view','View tutor records.'),
 ('tutors.manage','tutors','manage','Manage tutor records.'),
 ('finance.view','finance','view','View finance dashboards and reports.'),
 ('finance.manage','finance','manage','Manage financial records.'),
 ('billing.view','billing','view','View billing and subscription records.'),
 ('billing.manage','billing','manage','Manage billing and subscription workflows.'),
 ('hr.view','hr','view','View employee and recruitment records.'),
 ('hr.manage','hr','manage','Manage HR records and recruitment.'),
 ('analytics.view','analytics','view','View analytics and business intelligence.'),
 ('audit.view','audit','view','View authorized audit records.'),
 ('compliance.manage','compliance','manage','Manage compliance policies and retention controls.'),
 ('content.view','content','view','View courses and learning content.'),
 ('content.manage','content','manage','Create, review and publish learning content.'),
 ('support.view','support','view','View support tickets and learner issues.'),
 ('support.manage','support','manage','Manage support tickets and permitted account assistance.'),
 ('settings.manage','settings','manage','Manage workspace settings.'),
 ('roles.manage','roles','manage','Assign roles and manage permission mappings.'),
 ('feature_flags.manage','feature_flags','manage','Manage feature flags.'),
 ('database.view','database','view','View approved database diagnostics.'),
 ('database.manage','database','manage','Manage approved database operations.'),
 ('backups.manage','backups','manage','Manage backups and disaster recovery.'),
 ('api.view','api','view','View approved API diagnostics.'),
 ('notifications.manage','notifications','manage','Manage operational notifications.')
on conflict (permission_key) do update set
 module = excluded.module,
 action = excluded.action,
 description = excluded.description;

-- Founder receives every registered permission.
insert into public.main_role_permissions(role_id,permission_id)
select r.id,p.id from public.main_roles r cross join public.main_permissions p
where r.role_key='founder_ceo'
on conflict do nothing;

-- Bootstrap the existing sole operator as Founder. If zero or multiple active
-- administrators exist, leave Founder provisioning untouched for a manual review.
do $bootstrap$
declare
  active_admin_count integer;
  sole_admin_id uuid;
  founder_role_id uuid;
begin
  select count(*) into active_admin_count
  from public.profiles
  where role='admin' and account_status='active';
  if active_admin_count=1 then
    select id into sole_admin_id from public.profiles where role='admin' and account_status='active' limit 1;
    select id into founder_role_id from public.main_roles where role_key='founder_ceo';
    insert into public.main_user_roles(user_id,role_id,assigned_by)
    values(sole_admin_id,founder_role_id,null)
    on conflict(user_id,role_id) do nothing;
  end if;
end;
$bootstrap$;

-- Department roles receive only the permissions needed for their responsibilities.
with grants(role_key, permission_key) as (values
 ('coo','monitor.access'),('coo','command_center.view'),('coo','operations.view'),('coo','operations.manage'),
 ('coo','schools.view'),('coo','schools.manage'),('coo','users.view'),('coo','learners.view'),('coo','tutors.view'),('coo','analytics.view'),('coo','support.view'),
 ('cto','monitor.access'),('cto','infrastructure.view'),('cto','infrastructure.manage'),('cto','telemetry.view'),('cto','deployments.view'),('cto','deployments.manage'),('cto','ai.view'),('cto','ai.manage'),('cto','database.view'),('cto','database.manage'),('cto','backups.manage'),('cto','api.view'),('cto','security.view'),
 ('security_officer','monitor.access'),('security_officer','security.view'),('security_officer','security.manage'),('security_officer','audit.view'),('security_officer','users.view'),('security_officer','telemetry.view'),
 ('devops','monitor.access'),('devops','infrastructure.view'),('devops','infrastructure.manage'),('devops','telemetry.view'),('devops','deployments.view'),('devops','deployments.manage'),('devops','backups.manage'),('devops','api.view'),
 ('support','monitor.access'),('support','support.view'),('support','support.manage'),('support','learners.view'),('support','learners.manage'),('support','schools.view'),('support','users.view'),('support','notifications.manage'),
 ('finance','monitor.access'),('finance','finance.view'),('finance','finance.manage'),('finance','billing.view'),('finance','billing.manage'),
 ('hr','monitor.access'),('hr','hr.view'),('hr','hr.manage'),('hr','users.view'),
 ('data_analytics','monitor.access'),('data_analytics','analytics.view'),('data_analytics','telemetry.view'),
 ('ai_engineer','monitor.access'),('ai_engineer','ai.view'),('ai_engineer','ai.manage'),('ai_engineer','telemetry.view'),('ai_engineer','analytics.view'),
 ('school_success','monitor.access'),('school_success','schools.view'),('school_success','schools.manage'),('school_success','learners.view'),('school_success','learners.manage'),('school_success','tutors.view'),('school_success','tutors.manage'),('school_success','support.view'),('school_success','support.manage'),
 ('content_team','monitor.access'),('content_team','content.view'),('content_team','content.manage'),('content_team','learners.view'),
 ('marketing','monitor.access'),('marketing','analytics.view'),
 ('sales','monitor.access'),('sales','billing.view'),('sales','schools.view'),('sales','analytics.view'),
 ('compliance','monitor.access'),('compliance','audit.view'),('compliance','compliance.manage'),('compliance','security.view'),('compliance','users.view')
)
insert into public.main_role_permissions(role_id,permission_id)
select r.id,p.id from grants g
join public.main_roles r on r.role_key=g.role_key
join public.main_permissions p on p.permission_key=g.permission_key
on conflict do nothing;

create or replace function public.main_has_permission(required_permission text)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select
    auth.uid() is not null
    and coalesce(auth.jwt()->>'aal','') = 'aal2'
    and exists (
      select 1
      from public.main_user_roles ur
      join public.main_role_permissions rp on rp.role_id=ur.role_id
      join public.main_permissions p on p.id=rp.permission_id
      join public.main_roles r on r.id=ur.role_id
      where ur.user_id=auth.uid()
        and (ur.expires_at is null or ur.expires_at > now())
        and p.permission_key=required_permission
    );
$$;

create or replace function public.main_is_founder()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select auth.uid() is not null
    and coalesce(auth.jwt()->>'aal','') = 'aal2'
    and exists (
      select 1 from public.main_user_roles ur
      join public.main_roles r on r.id=ur.role_id
      where ur.user_id=auth.uid()
        and r.role_key='founder_ceo'
        and (ur.expires_at is null or ur.expires_at > now())
    );
$$;

create or replace function public.main_assign_role(target_user_id uuid, target_role_key text, expires_at timestamptz default null)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare target_role_id uuid;
begin
  if auth.uid() is null or not public.main_has_permission('roles.manage') then
    raise exception 'Forbidden' using errcode='42501';
  end if;
  if target_role_key='founder_ceo' and not public.main_is_founder() then
    raise exception 'Only the active Founder can assign Founder access' using errcode='42501';
  end if;
  select id into target_role_id from public.main_roles where role_key=target_role_key;
  if target_role_id is null then raise exception 'Unknown role' using errcode='22023'; end if;
  insert into public.main_user_roles(user_id,role_id,assigned_by,expires_at)
  values(target_user_id,target_role_id,auth.uid(),expires_at)
  on conflict(user_id,role_id) do update set assigned_by=excluded.assigned_by, assigned_at=now(), expires_at=excluded.expires_at;
end;
$$;

create or replace function public.main_revoke_role(target_user_id uuid, target_role_key text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $revoke$
declare target_role_id uuid;
begin
  if auth.uid() is null or not public.main_has_permission('roles.manage') then
    raise exception 'Forbidden' using errcode='42501';
  end if;
  if target_user_id=auth.uid() then
    raise exception 'You cannot revoke your own role through this workspace' using errcode='42501';
  end if;
  if target_role_key='founder_ceo' and not public.main_is_founder() then
    raise exception 'Only the active Founder can revoke Founder access' using errcode='42501';
  end if;
  select id into target_role_id from public.main_roles where role_key=target_role_key;
  if target_role_id is null then raise exception 'Unknown role' using errcode='22023'; end if;
  delete from public.main_user_roles where user_id=target_user_id and role_id=target_role_id;
end;
$revoke$;

-- One-time provisioning entry point. Only the trusted Supabase service role can invoke it.
create or replace function public.main_bootstrap_founder(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare founder_role_id uuid;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Forbidden' using errcode='42501';
  end if;
  select id into founder_role_id from public.main_roles where role_key='founder_ceo';
  if founder_role_id is null then raise exception 'Founder role is not configured' using errcode='55000'; end if;
  insert into public.main_user_roles(user_id,role_id,assigned_by)
  values(target_user_id,founder_role_id,null)
  on conflict(user_id,role_id) do nothing;
end;
$$;

alter table public.main_roles enable row level security;
alter table public.main_permissions enable row level security;
alter table public.main_role_permissions enable row level security;
alter table public.main_user_roles enable row level security;

drop policy if exists main_roles_read on public.main_roles;
create policy main_roles_read on public.main_roles for select to authenticated
using (public.main_has_permission('monitor.access'));
drop policy if exists main_roles_manage on public.main_roles;
create policy main_roles_manage on public.main_roles for all to authenticated
using (public.main_has_permission('roles.manage'))
with check (public.main_has_permission('roles.manage'));

drop policy if exists main_permissions_read on public.main_permissions;
create policy main_permissions_read on public.main_permissions for select to authenticated
using (public.main_has_permission('monitor.access'));
drop policy if exists main_permissions_manage on public.main_permissions;
create policy main_permissions_manage on public.main_permissions for all to authenticated
using (public.main_is_founder())
with check (public.main_is_founder());

drop policy if exists main_role_permissions_read on public.main_role_permissions;
create policy main_role_permissions_read on public.main_role_permissions for select to authenticated
using (public.main_has_permission('monitor.access'));
drop policy if exists main_role_permissions_manage on public.main_role_permissions;
create policy main_role_permissions_manage on public.main_role_permissions for all to authenticated
using (public.main_is_founder())
with check (public.main_is_founder());

drop policy if exists main_user_roles_read on public.main_user_roles;
create policy main_user_roles_read on public.main_user_roles for select to authenticated
using (user_id=auth.uid() or public.main_has_permission('roles.manage'));
drop policy if exists main_user_roles_manage on public.main_user_roles;
create policy main_user_roles_manage on public.main_user_roles for all to authenticated
using (public.main_has_permission('roles.manage'))
with check (public.main_has_permission('roles.manage'));

revoke all on public.main_roles,public.main_permissions,public.main_role_permissions,public.main_user_roles from anon;
grant select on public.main_roles,public.main_permissions,public.main_role_permissions,public.main_user_roles to authenticated;
revoke all on function public.main_bootstrap_founder(uuid) from public,anon,authenticated;
grant execute on function public.main_bootstrap_founder(uuid) to service_role;
revoke all on function public.main_assign_role(uuid,text,timestamptz) from public,anon;
grant execute on function public.main_assign_role(uuid,text,timestamptz) to authenticated;
revoke all on function public.main_revoke_role(uuid,text) from public,anon;
grant execute on function public.main_revoke_role(uuid,text) to authenticated;
grant execute on function public.main_has_permission(text) to authenticated;
grant execute on function public.main_is_founder() to authenticated;
