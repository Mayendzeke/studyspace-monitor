create table if not exists public.studyspace_book_source_files (
  book_id uuid primary key references public.studyspace_books(id) on delete cascade,
  source_storage_path text not null unique,
  source_file_name text not null,
  source_mime_type text not null default 'application/octet-stream',
  source_file_size bigint not null check (source_file_size >= 0),
  source_uploaded_at timestamptz not null default now(),
  source_uploaded_by uuid not null references auth.users(id)
);

alter table public.studyspace_book_source_files enable row level security;
revoke all on public.studyspace_book_source_files from public, anon;
grant select, insert, update, delete on public.studyspace_book_source_files to authenticated;

drop policy if exists "Study Space admins read book source files" on public.studyspace_book_source_files;
create policy "Study Space admins read book source files"
  on public.studyspace_book_source_files for select to authenticated
  using (public.is_studyspace_admin());

drop policy if exists "Study Space admins add draft book source files" on public.studyspace_book_source_files;
create policy "Study Space admins add draft book source files"
  on public.studyspace_book_source_files for insert to authenticated
  with check (
    public.is_studyspace_admin()
    and source_uploaded_by = auth.uid()
    and exists (select 1 from public.studyspace_books b where b.id = studyspace_book_source_files.book_id and b.status = 'draft')
  );

drop policy if exists "Study Space admins update draft book source files" on public.studyspace_book_source_files;
create policy "Study Space admins update draft book source files"
  on public.studyspace_book_source_files for update to authenticated
  using (public.is_studyspace_admin())
  with check (
    public.is_studyspace_admin()
    and source_uploaded_by = auth.uid()
    and exists (select 1 from public.studyspace_books b where b.id = book_id and b.status = 'draft')
  );

drop policy if exists "Study Space admins delete book source files" on public.studyspace_book_source_files;
create policy "Study Space admins delete book source files"
  on public.studyspace_book_source_files for delete to authenticated
  using (public.is_studyspace_admin());

comment on table public.studyspace_book_source_files is 'Private administrator-only source manuscript file records for Reading Library books. Storage paths are intentionally excluded from the learner-facing book table.';
