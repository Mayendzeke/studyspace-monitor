-- Founder-only Google Drive file registry and short-lived upload operations.
-- File bytes remain in Google Drive; this database stores metadata and integrity hashes only.

create table if not exists public.studyspace_storage_upload_operations (
  id uuid primary key default gen_random_uuid(),
  folder_key text not null check (folder_key in (
    'reading_library','learning_resources','approved_media','monitor_archives'
  )),
  file_name text not null check (length(file_name) between 1 and 180),
  mime_type text not null check (mime_type in (
    'application/pdf','text/plain','image/jpeg','image/png','image/webp',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  )),
  expected_size bigint not null check (expected_size between 1 and 26214400),
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  status text not null default 'pending' check (status in ('pending','ready','failed')),
  expires_at timestamptz not null default (now() + interval '30 minutes'),
  created_at timestamptz not null default now(),
  finalized_at timestamptz
);

create table if not exists public.studyspace_storage_files (
  id uuid primary key default gen_random_uuid(),
  upload_operation_id uuid not null unique references public.studyspace_storage_upload_operations(id) on delete restrict,
  folder_key text not null check (folder_key in (
    'reading_library','learning_resources','approved_media','monitor_archives'
  )),
  drive_file_id text not null unique,
  file_name text not null check (length(file_name) between 1 and 180),
  mime_type text not null check (mime_type in (
    'application/pdf','text/plain','image/jpeg','image/png','image/webp',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  )),
  file_size bigint not null check (file_size between 1 and 26214400),
  sha256_hex text not null check (sha256_hex ~ '^[0-9a-f]{64}$'),
  integrity_status text not null default 'verified' check (integrity_status in ('verified','failed')),
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  uploaded_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.studyspace_storage_upload_operations enable row level security;
alter table public.studyspace_storage_files enable row level security;
revoke all on public.studyspace_storage_upload_operations from anon, authenticated, public;
revoke all on public.studyspace_storage_files from anon, authenticated, public;
grant all on public.studyspace_storage_upload_operations to service_role;
grant all on public.studyspace_storage_files to service_role;

create index if not exists studyspace_storage_upload_operations_actor_status_idx
  on public.studyspace_storage_upload_operations(actor_user_id, status, expires_at);
create index if not exists studyspace_storage_files_folder_uploaded_idx
  on public.studyspace_storage_files(folder_key, uploaded_at desc);

comment on table public.studyspace_storage_upload_operations is
  'Short-lived Founder-authorized upload intents. Resumable session URLs are never stored.';
comment on table public.studyspace_storage_files is
  'Verified Google Drive file registry. Contains metadata and SHA-256 only; file bytes remain in Drive.';
