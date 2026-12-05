-- Pre-MFA gate: confirm that a signed-in identity has an active Monitor role.
-- This reveals only a boolean and grants no access to protected data or operations.
create or replace function public.main_has_active_monitor_role()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.profiles p
      join public.main_user_roles ur on ur.user_id=p.id
      join public.main_role_permissions rp on rp.role_id=ur.role_id
      join public.main_permissions permission on permission.id=rp.permission_id
      where p.id=auth.uid()
        and p.account_status='active'
        and permission.permission_key='monitor.access'
        and (ur.expires_at is null or ur.expires_at>now())
    );
$$;

revoke all on function public.main_has_active_monitor_role() from public, anon;
grant execute on function public.main_has_active_monitor_role() to authenticated;
