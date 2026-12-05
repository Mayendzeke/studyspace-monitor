-- Add the remaining department workspaces so every registered role has a permission-scoped home.
insert into public.main_permissions(permission_key,module,action,description) values
 ('growth.view','growth','view','View marketing and growth operations.'),
 ('growth.manage','growth','manage','Manage approved marketing and growth workflows.'),
 ('commercial.view','commercial','view','View sales and commercial operations.'),
 ('commercial.manage','commercial','manage','Manage sales and commercial workflows.')
on conflict(permission_key) do update set module=excluded.module,action=excluded.action,description=excluded.description;

with grants(role_key,permission_key) as (values
 ('coo','operations.view'),('coo','operations.manage'),
 ('support','support.view'),('support','support.manage'),
 ('school_success','support.view'),('school_success','support.manage'),
 ('content_team','content.view'),('content_team','content.manage'),
 ('marketing','growth.view'),('marketing','growth.manage'),
 ('sales','commercial.view'),('sales','commercial.manage')
)
insert into public.main_role_permissions(role_id,permission_id)
select r.id,p.id from grants g join public.main_roles r on r.role_key=g.role_key
join public.main_permissions p on p.permission_key=g.permission_key
on conflict do nothing;

alter table public.monitor_operations_records
  drop constraint if exists monitor_operations_records_module_check;
alter table public.monitor_operations_records
  add constraint monitor_operations_records_module_check
  check (module in ('security','telemetry','infrastructure','ai','analytics','finance','hr','deployments','recovery','integrations','operations','support','schools','content','growth','commercial'));

drop policy if exists monitor_operations_records_read on public.monitor_operations_records;
create policy monitor_operations_records_read on public.monitor_operations_records
for select to authenticated using (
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
    when 'operations' then public.main_has_permission('operations.view')
    when 'support' then public.main_has_permission('support.view')
    when 'schools' then public.main_has_permission('schools.view')
    when 'content' then public.main_has_permission('content.view')
    when 'growth' then public.main_has_permission('growth.view')
    when 'commercial' then public.main_has_permission('commercial.view')
    else false
  end
);
drop policy if exists monitor_operations_records_insert on public.monitor_operations_records;
create policy monitor_operations_records_insert on public.monitor_operations_records
for insert to authenticated with check (
  created_by=(select auth.uid()) and updated_by=(select auth.uid()) and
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
    when 'operations' then public.main_has_permission('operations.manage')
    when 'support' then public.main_has_permission('support.manage')
    when 'schools' then public.main_has_permission('schools.manage')
    when 'content' then public.main_has_permission('content.manage')
    when 'growth' then public.main_has_permission('growth.manage')
    when 'commercial' then public.main_has_permission('commercial.manage')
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
    when 'operations' then public.main_has_permission('operations.manage')
    when 'support' then public.main_has_permission('support.manage')
    when 'schools' then public.main_has_permission('schools.manage')
    when 'content' then public.main_has_permission('content.manage')
    when 'growth' then public.main_has_permission('growth.manage')
    when 'commercial' then public.main_has_permission('commercial.manage')
    else false
  end
)
with check (
  updated_by=(select auth.uid()) and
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
    when 'operations' then public.main_has_permission('operations.manage')
    when 'support' then public.main_has_permission('support.manage')
    when 'schools' then public.main_has_permission('schools.manage')
    when 'content' then public.main_has_permission('content.manage')
    when 'growth' then public.main_has_permission('growth.manage')
    when 'commercial' then public.main_has_permission('commercial.manage')
    else false
  end
);
drop policy if exists monitor_operations_records_delete on public.monitor_operations_records;
create policy monitor_operations_records_delete on public.monitor_operations_records
for delete to authenticated using (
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
    when 'operations' then public.main_has_permission('operations.manage')
    when 'support' then public.main_has_permission('support.manage')
    when 'schools' then public.main_has_permission('schools.manage')
    when 'content' then public.main_has_permission('content.manage')
    when 'growth' then public.main_has_permission('growth.manage')
    when 'commercial' then public.main_has_permission('commercial.manage')
    else false
  end
);
