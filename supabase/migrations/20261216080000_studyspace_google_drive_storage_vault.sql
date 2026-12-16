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
