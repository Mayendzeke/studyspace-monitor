-- Founder-led Monitor operations records with module-scoped RLS and immutable audit trail.
-- This migration adds an operational data plane without changing learner data or authentication identities.

insert into public.main_permissions(permission_key,module,action,description) values
 ('analytics.manage','analytics','manage','Manage governed analytics annotations and reporting workflows.'),
 ('integrations.view','integrations','view','View registered operational integrations and connection status.'),
 ('integrations.manage','integrations','manage','Register and maintain approved operational integrations.'),
 ('recovery.view','recovery','view','View backup and disaster-recovery evidence.')
on conflict(permission_key) do update set module=excluded.module,action=excluded.action,description=excluded.description;

with grants(role_key,permission_key) as (values
 ('coo','analytics.view'),
 ('cto','analytics.view'),('cto','integrations.view'),('cto','integrations.manage'),('cto','recovery.view'),
 ('devops','integrations.view'),('devops','integrations.manage'),('devops','recovery.view'),
 ('security_officer','integrations.view'),
 ('data_analytics','analytics.view'),('data_analytics','analytics.manage'),
 ('ai_engineer','analytics.view'),
 ('finance','analytics.view'),
 ('compliance','recovery.view'),('compliance','integrations.view')
)
insert into public.main_role_permissions(role_id,permission_id)
select r.id,p.id from grants g
join public.main_roles r on r.role_key=g.role_key
join public.main_permissions p on p.permission_key=g.permission_key
on conflict do nothing;

-- Founder always receives newly registered permissions as well.
insert into public.main_role_permissions(role_id,permission_id)
select r.id,p.id from public.main_roles r cross join public.main_permissions p
where r.role_key='founder_ceo'
on conflict do nothing;

create table if not exists public.monitor_operations_records (
  id uuid primary key default gen_random_uuid(),
  module text not null check (module in ('security','telemetry','infrastructure','ai','analytics','finance','hr','deployments','recovery','integrations')),
  record_type text not null default 'operational_record' check (char_length(record_type) between 1 and 80),
  title text not null check (char_length(title) between 1 and 180),
  description text not null default '' check (char_length(description) <= 5000),
  status text not null default 'open' check (status in ('open','investigating','in_progress','resolved','closed','healthy','degraded','failed','planned','completed')),
  severity text not null default 'info' check (severity in ('info','low','medium','high','critical')),
  source text not null default 'monitor' check (char_length(source) <= 120),
  external_ref text check (external_ref is null or char_length(external_ref) <= 240),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload)='object' and pg_column_size(payload) <= 32768),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid()
);

create index if not exists monitor_operations_records_module_time_idx
  on public.monitor_operations_records(module,occurred_at desc);
create index if not exists monitor_operations_records_module_status_idx
  on public.monitor_operations_records(module,status,severity);

alter table public.monitor_operations_records enable row level security;
drop policy if exists monitor_operations_records_read on public.monitor_operations_records;
create policy monitor_operations_records_read on public.monitor_operations_records
for select to authenticated
using (
  case module
    when 'security' then public.main_has_permission('security.view')
    when 'telemetry' then public.main_has_permission('telemetry.view')
    when 'infrastructure' then public.main_has_permission('infrastructure.view')
    when 'ai' then public.main_has_permission('ai.view')
    when 'analytics' then public.main_has_permission('analytics.view')
    when 'finance' then public.main_has_permission('finance.view')
    when 'hr' then public.main_has_permission('hr.view')
    when 'deployments' then public.main_has_permission('deployments.view')
    when 'recovery' then public.main_has_permission('recovery.view') or public.main_has_permission('backups.manage')
    when 'integrations' then public.main_has_permission('integrations.view')
    else false
  end
);
drop policy if exists monitor_operations_records_insert on public.monitor_operations_records;
create policy monitor_operations_records_insert on public.monitor_operations_records
for insert to authenticated
with check (
  created_by = (select auth.uid()) and updated_by = (select auth.uid()) and
  case module
    when 'security' then public.main_has_permission('security.manage')
    when 'telemetry' then public.main_has_permission('infrastructure.manage')
    when 'infrastructure' then public.main_has_permission('infrastructure.manage')
    when 'ai' then public.main_has_permission('ai.manage')
    when 'analytics' then public.main_has_permission('analytics.manage')
    when 'finance' then public.main_has_permission('finance.manage')
    when 'hr' then public.main_has_permission('hr.manage')
    when 'deployments' then public.main_has_permission('deployments.manage')
    when 'recovery' then public.main_has_permission('backups.manage')
    when 'integrations' then public.main_has_permission('integrations.manage')
    else false
  end
);
drop policy if exists monitor_operations_records_update on public.monitor_operations_records;
create policy monitor_operations_records_update on public.monitor_operations_records
for update to authenticated
using (
  case module
    when 'security' then public.main_has_permission('security.manage')
    when 'telemetry' then public.main_has_permission('infrastructure.manage')
    when 'infrastructure' then public.main_has_permission('infrastructure.manage')
    when 'ai' then public.main_has_permission('ai.manage')
    when 'analytics' then public.main_has_permission('analytics.manage')
    when 'finance' then public.main_has_permission('finance.manage')
    when 'hr' then public.main_has_permission('hr.manage')
    when 'deployments' then public.main_has_permission('deployments.manage')
    when 'recovery' then public.main_has_permission('backups.manage')
    when 'integrations' then public.main_has_permission('integrations.manage')
    else false
  end
)
with check (
  updated_by = (select auth.uid()) and
  case module
    when 'security' then public.main_has_permission('security.manage')
    when 'telemetry' then public.main_has_permission('infrastructure.manage')
    when 'infrastructure' then public.main_has_permission('infrastructure.manage')
    when 'ai' then public.main_has_permission('ai.manage')
    when 'analytics' then public.main_has_permission('analytics.manage')
    when 'finance' then public.main_has_permission('finance.manage')
    when 'hr' then public.main_has_permission('hr.manage')
    when 'deployments' then public.main_has_permission('deployments.manage')
    when 'recovery' then public.main_has_permission('backups.manage')
    when 'integrations' then public.main_has_permission('integrations.manage')
    else false
  end
);
drop policy if exists monitor_operations_records_delete on public.monitor_operations_records;
create policy monitor_operations_records_delete on public.monitor_operations_records
for delete to authenticated
using (
  case module
    when 'security' then public.main_has_permission('security.manage')
    when 'telemetry' then public.main_has_permission('infrastructure.manage')
    when 'infrastructure' then public.main_has_permission('infrastructure.manage')
    when 'ai' then public.main_has_permission('ai.manage')
    when 'analytics' then public.main_has_permission('analytics.manage')
    when 'finance' then public.main_has_permission('finance.manage')
    when 'hr' then public.main_has_permission('hr.manage')
    when 'deployments' then public.main_has_permission('deployments.manage')
    when 'recovery' then public.main_has_permission('backups.manage')
    when 'integrations' then public.main_has_permission('integrations.manage')
    else false
  end
);

create table if not exists public.monitor_operations_audit (
  id bigint generated always as identity primary key,
  record_id uuid,
  module text not null,
  action text not null check (action in ('INSERT','UPDATE','DELETE')),
  actor_id uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now(),
  before_state jsonb,
  after_state jsonb
);
create index if not exists monitor_operations_audit_module_time_idx
  on public.monitor_operations_audit(module,changed_at desc);
alter table public.monitor_operations_audit enable row level security;
drop policy if exists monitor_operations_audit_read on public.monitor_operations_audit;
create policy monitor_operations_audit_read on public.monitor_operations_audit
for select to authenticated
using (public.main_has_permission('audit.view'));

create or replace function public.monitor_operations_audit_write()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.monitor_operations_audit(record_id,module,action,actor_id,after_state)
    values(new.id,new.module,tg_op,auth.uid(),jsonb_build_object('title',new.title,'status',new.status,'severity',new.severity));
    return new;
  elsif tg_op = 'UPDATE' then
    new.updated_at = now();
    insert into public.monitor_operations_audit(record_id,module,action,actor_id,before_state,after_state)
    values(new.id,new.module,tg_op,auth.uid(),jsonb_build_object('title',old.title,'status',old.status,'severity',old.severity),jsonb_build_object('title',new.title,'status',new.status,'severity',new.severity));
    return new;
  else
    insert into public.monitor_operations_audit(record_id,module,action,actor_id,before_state)
    values(old.id,old.module,tg_op,auth.uid(),jsonb_build_object('title',old.title,'status',old.status,'severity',old.severity));
    return old;
  end if;
end;
$$;
revoke all on function public.monitor_operations_audit_write() from public,anon,authenticated;
drop trigger if exists monitor_operations_records_audit on public.monitor_operations_records;
create trigger monitor_operations_records_audit
before insert or update or delete on public.monitor_operations_records
for each row execute function public.monitor_operations_audit_write();

grant select,insert,update,delete on public.monitor_operations_records to authenticated;
grant select on public.monitor_operations_audit to authenticated;
revoke all on public.monitor_operations_records,public.monitor_operations_audit from anon;

-- The permission predicates are only meaningful for signed-in users and must not be exposed to anon.
revoke all on function public.main_has_permission(text) from public,anon;
grant execute on function public.main_has_permission(text) to authenticated;
revoke all on function public.main_is_founder() from public,anon;
grant execute on function public.main_is_founder() to authenticated;
