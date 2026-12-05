-- Ensure HR policy checks are not constrained by profiles-table RLS for non-Founder HR users.
create or replace function public.monitor_hr_profile_is_staff(target_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select public.main_has_permission('hr.manage')
    and exists(select 1 from public.profiles p where p.id=target_profile_id and p.role='staff');
$$;
revoke all on function public.monitor_hr_profile_is_staff(uuid) from public,anon;
grant execute on function public.monitor_hr_profile_is_staff(uuid) to authenticated;

drop policy if exists monitor_hr_staff_records_insert on public.monitor_hr_staff_records;
create policy monitor_hr_staff_records_insert on public.monitor_hr_staff_records
for insert to authenticated with check (
  public.main_has_permission('hr.manage') and created_by=(select auth.uid()) and updated_by=(select auth.uid())
  and public.monitor_hr_profile_is_staff(profile_id)
);
drop policy if exists monitor_hr_staff_records_update on public.monitor_hr_staff_records;
create policy monitor_hr_staff_records_update on public.monitor_hr_staff_records
for update to authenticated using (public.main_has_permission('hr.manage'))
with check (
  public.main_has_permission('hr.manage') and updated_by=(select auth.uid())
  and public.monitor_hr_profile_is_staff(profile_id)
);
