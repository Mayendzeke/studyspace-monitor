-- Service-role-only metadata for the app-managed Google Drive folder structure.
create table if not exists public.studyspace_storage_folders (
  folder_key text primary key check (folder_key in (
    'reading_library','learning_resources','approved_media',
    'encrypted_backups','monitor_archives','recovery_versions'
  )),
  name text not null,
  drive_folder_id text not null unique,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.studyspace_storage_audit_log (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  event text not null check (length(event) between 1 and 100),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.studyspace_storage_operation_locks (
  operation_key text primary key check (operation_key = 'google_drive_folder_provisioning'),
  lock_token uuid,
  locked_until timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.studyspace_storage_folders enable row level security;
alter table public.studyspace_storage_audit_log enable row level security;
alter table public.studyspace_storage_operation_locks enable row level security;

revoke all on public.studyspace_storage_folders from anon, authenticated, public;
revoke all on public.studyspace_storage_audit_log from anon, authenticated, public;
revoke all on public.studyspace_storage_operation_locks from anon, authenticated, public;
grant all on public.studyspace_storage_folders to service_role;
grant insert on public.studyspace_storage_audit_log to service_role;
grant all on public.studyspace_storage_operation_locks to service_role;
grant usage, select on sequence public.studyspace_storage_audit_log_id_seq to service_role;

comment on table public.studyspace_storage_folders is
  'Service-role-only mapping of approved Study Space folder keys to app-managed Google Drive folder IDs.';
comment on table public.studyspace_storage_audit_log is
  'Append-only operational audit events for privileged Study Space storage actions. No OAuth credentials or file contents belong here.';
comment on table public.studyspace_storage_operation_locks is
  'Service-role-only short lease preventing concurrent Google Drive folder provisioning requests.';
