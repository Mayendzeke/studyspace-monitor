-- Founder identity is an authorization label/navigation decision, not a
-- permission grant. The caller must still pass AAL2 for every protected
-- operation through main_has_permission and the module-specific RLS policies.
-- Do not make Founder identity depend on a potentially stale JWT AAL claim.
create or replace function public.main_is_founder()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.profiles profile
      where profile.id=auth.uid()
        and profile.role='admin'
        and profile.account_status='active'
    )
    and exists (
      select 1
      from public.main_user_roles ur
      join public.main_roles r on r.id=ur.role_id
      where ur.user_id=auth.uid()
        and r.role_key='founder_ceo'
        and (ur.expires_at is null or ur.expires_at>now())
    );
$$;

revoke all on function public.main_is_founder() from public, anon;
grant execute on function public.main_is_founder() to authenticated;
