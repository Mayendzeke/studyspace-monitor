-- Keep department assignments separate from learner and Founder identities.
create or replace function public.main_assign_role(target_user_id uuid, target_role_key text, expires_at timestamptz default null)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  target_role_id uuid;
  target_profile_role text;
begin
  if auth.uid() is null or not public.main_has_permission('roles.manage') or not public.main_is_founder() then
    raise exception 'Only the active Founder can assign department roles' using errcode='42501';
  end if;
  if target_role_key='founder_ceo' then
    raise exception 'Founder access is provisioned separately and cannot be assigned from department access control' using errcode='42501';
  end if;
  select role into target_profile_role from public.profiles where id=target_user_id;
  if target_profile_role is distinct from 'staff' then
    raise exception 'Department roles can only be assigned to staff profiles' using errcode='42501';
  end if;
  select id into target_role_id from public.main_roles where role_key=target_role_key;
  if target_role_id is null then raise exception 'Unknown department role' using errcode='22023'; end if;
  insert into public.main_user_roles(user_id,role_id,assigned_by,expires_at)
  values(target_user_id,target_role_id,auth.uid(),expires_at)
  on conflict(user_id,role_id) do update
  set assigned_by=excluded.assigned_by,assigned_at=now(),expires_at=excluded.expires_at;
end;
$$;

create or replace function public.main_revoke_role(target_user_id uuid, target_role_key text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  target_role_id uuid;
  target_profile_role text;
begin
  if auth.uid() is null or not public.main_has_permission('roles.manage') or not public.main_is_founder() then
    raise exception 'Only the active Founder can revoke department roles' using errcode='42501';
  end if;
  if target_user_id=auth.uid() or target_role_key='founder_ceo' then
    raise exception 'Founder access cannot be revoked through department access control' using errcode='42501';
  end if;
  select role into target_profile_role from public.profiles where id=target_user_id;
  if target_profile_role is distinct from 'staff' then
    raise exception 'Department roles can only be revoked from staff profiles' using errcode='42501';
  end if;
  select id into target_role_id from public.main_roles where role_key=target_role_key;
  if target_role_id is null then raise exception 'Unknown department role' using errcode='22023'; end if;
  delete from public.main_user_roles where user_id=target_user_id and role_id=target_role_id;
end;
$$;

revoke all on function public.main_assign_role(uuid,text,timestamptz) from public,anon;
grant execute on function public.main_assign_role(uuid,text,timestamptz) to authenticated;
revoke all on function public.main_revoke_role(uuid,text) from public,anon;
grant execute on function public.main_revoke_role(uuid,text) to authenticated;
