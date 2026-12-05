-- Let telemetry and infrastructure departments read only their own provider check stream.
drop policy if exists monitor_integration_checks_read on public.monitor_integration_checks;
create policy monitor_integration_checks_read on public.monitor_integration_checks
for select to authenticated using (
  public.main_has_permission('integrations.view')
  or (public.main_has_permission('telemetry.view') and provider_key='supabase_management' and check_type='logs')
  or (public.main_has_permission('infrastructure.view') and provider_key='supabase_management' and check_type='metrics')
  or (public.main_has_permission('recovery.view') and check_type='backup_inventory')
);
