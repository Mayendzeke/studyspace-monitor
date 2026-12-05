-- Make account activation part of every Monitor permission decision.
-- Disabling a staff profile immediately blocks new database requests, even while an old JWT remains valid.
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
      select 1 from public.profiles profile
      where profile.id=auth.uid()
        and profile.account_status='active'
        and profile.role in ('admin','staff')
    )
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
      select 1 from public.profiles profile
      where profile.id=auth.uid()
        and profile.role='admin'
        and profile.account_status='active'
    )
    and exists (
      select 1 from public.main_user_roles ur
      join public.main_roles r on r.id=ur.role_id
      where ur.user_id=auth.uid()
        and r.role_key='founder_ceo'
        and (ur.expires_at is null or ur.expires_at > now())
    );
$$;

revoke all on function public.main_has_permission(text) from public,anon;
grant execute on function public.main_has_permission(text) to authenticated;
revoke all on function public.main_is_founder() from public,anon;
grant execute on function public.main_is_founder() to authenticated;
