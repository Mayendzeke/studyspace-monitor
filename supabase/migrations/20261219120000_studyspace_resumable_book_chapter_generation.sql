-- Private, resumable checkpoints for long Gemini chapter generation.
-- Partial chapter sections never enter the public Reading Library tables.
create table if not exists private.studyspace_book_chapter_generation_sessions (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.studyspace_books(id) on delete cascade,
  chapter_number integer not null check (chapter_number between 1 and 300),
  requested_by uuid not null references auth.users(id) on delete cascade,
  is_revision boolean not null,
  status text not null default 'in_progress'
    check (status in ('in_progress', 'prepared', 'saved', 'abandoned')),
  parts jsonb not null default '[]'::jsonb
    check (jsonb_typeof(parts) = 'array' and octet_length(parts::text) <= 1800000),
  prepared_output jsonb
    check (prepared_output is null or octet_length(prepared_output::text) <= 1800000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '48 hours'
);

create unique index if not exists studyspace_book_generation_one_active_session_idx
  on private.studyspace_book_chapter_generation_sessions(book_id, chapter_number, requested_by)
  where status = 'in_progress';

create index if not exists studyspace_book_generation_sessions_expiry_idx
  on private.studyspace_book_chapter_generation_sessions(expires_at)
  where status in ('in_progress', 'prepared');

alter table private.studyspace_book_chapter_generation_sessions enable row level security;\nrevoke all on table private.studyspace_book_chapter_generation_sessions from public, anon, authenticated;
grant usage on schema private to service_role;
grant all on table private.studyspace_book_chapter_generation_sessions to service_role;
