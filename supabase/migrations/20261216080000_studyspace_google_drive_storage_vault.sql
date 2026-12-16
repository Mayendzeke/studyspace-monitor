create table if not exists public.studyspace_storage_connections (
  provider text primary key check (provider = 'google_drive'),
  account_email text,
  provider_subject text,
  granted_scopes text[] not null default '{}',
  connection_status text not null default 'disconnected'
    check (connection_status in ('disconnected','connected','reauthorization_required','error')),
  token_expires_at timestamptz,
  connected_by uuid references auth.users(id) on delete set null,
  connected_at timestamptz,
  last_health_check_at timestamptz,
  last_error_code text,
  updated_at timestamptz not null default now()
);

create table if not exists public.studyspace_storage_oauth_states (
  state_hash text primary key,
  code_verifier text not null,
  created_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists studyspace_storage_oauth_states_expiry_idx
  on public.studyspace_storage_oauth_states (expires_at);

alter table public.studyspace_storage_connections enable row level security;
alter table public.studyspace_storage_oauth_states enable row level security;

revoke all on public.studyspace_storage_connections from anon, authenticated, public;
revoke all on public.studyspace_storage_oauth_states from anon, authenticated, public;
grant all on public.studyspace_storage_connections to service_role;
grant all on public.studyspace_storage_oauth_states to service_role;

comment on table public.studyspace_storage_connections is
  'Provider connection metadata. Google OAuth refresh tokens are stored separately in Supabase Vault, never in this table.';
comment on table public.studyspace_storage_oauth_states is
  'Single-use, short-lived Google Drive OAuth state hashes and PKCE verifiers. Accessible only to service_role.';


-- Extend the existing service-role-only credential allowlist for the Google Drive
-- refresh token. CREATE OR REPLACE preserves the existing function ACLs.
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
  select decrypted_secret into result from vault.decrypted_secrets where name=p_name limit 1;
  return result;
end;
$function$;

create or replace function public.monitor_store_integration_secret(
  p_name text,
  p_secret text,
  p_description text default ''
)
returns void
language plpgsql
security definer
set search_path to 'public', 'auth', 'vault'
as $function$
declare existing_id uuid;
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
  if p_secret is null or length(p_secret)<20 or length(p_secret)>4096 then
    raise exception 'Integration credential length is invalid' using errcode='22023';
  end if;
  select id into existing_id from vault.decrypted_secrets where name=p_name limit 1;
  if existing_id is null then
    perform vault.create_secret(p_secret,p_name,left(coalesce(p_description,''),240),null);
  else
    perform vault.update_secret(existing_id,p_secret,p_name,left(coalesce(p_description,''),240),null);
  end if;
end;
$function$;
