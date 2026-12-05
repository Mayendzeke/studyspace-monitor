-- Founder always receives every registered permission, including modules added after initial RBAC setup.
insert into public.main_role_permissions(role_id,permission_id)
select r.id,p.id from public.main_roles r cross join public.main_permissions p
where r.role_key='founder_ceo'
on conflict do nothing;

create or replace function public.main_grant_new_permission_to_founder()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
begin
  insert into public.main_role_permissions(role_id,permission_id)
  select r.id,new.id from public.main_roles r where r.role_key='founder_ceo'
  on conflict do nothing;
  return new;
end;
$$;
revoke all on function public.main_grant_new_permission_to_founder() from public,anon,authenticated;
drop trigger if exists main_permissions_founder_default_grant on public.main_permissions;
create trigger main_permissions_founder_default_grant
after insert on public.main_permissions
for each row execute function public.main_grant_new_permission_to_founder();
