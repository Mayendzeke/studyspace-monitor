-- Return the decrypted Vault value to trusted server-side callers.
-- vault.decrypted_secrets.secret is the encrypted ciphertext; the plaintext
-- credential is exposed only through decrypted_secret.
create or replace function public.monitor_get_integration_secret(p_name text)
returns text
language plpgsql
stable
security definer
set search_path to 'public', 'auth', 'vault'
as $function$
declare result text;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role is required' using errcode='42501';
  end if;
  if p_name not in (
    'studyspace_monitor_supabase_management_token',
    'studyspace_monitor_github_actions_token',
    'studyspace_google_drive_refresh_token'
  ) then
    raise exception 'Unsupported integration secret name' using errcode='22023';
  end if;
  select decrypted_secret into result
  from vault.decrypted_secrets
  where name=p_name
  limit 1;
  return result;
end;
$function$;
