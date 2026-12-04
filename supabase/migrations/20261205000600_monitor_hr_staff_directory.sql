alter table public.monitor_hr_staff_records
  add column if not exists staff_name text not null default '' check (char_length(staff_name) <= 120);

create or replace function public.monitor_hr_staff_directory()
returns table(profile_id uuid,display_name text,account_status text)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if not public.main_has_permission('hr.view') then
    raise exception 'HR permission is required' using errcode='42501';
  end if;
  return query
  select p.id,coalesce(nullif(p.preferred_name,''),nullif(p.full_name,''),'Staff member'),p.account_status
  from public.profiles p
  where p.role='staff'
  order by coalesce(nullif(p.preferred_name,''),nullif(p.full_name,''),'Staff member');
end;
$$;
revoke all on function public.monitor_hr_staff_directory() from public,anon;
grant execute on function public.monitor_hr_staff_directory() to authenticated;
