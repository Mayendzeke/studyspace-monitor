alter table public.studyspace_books
  add column if not exists source_storage_path text,
  add column if not exists source_file_name text,
  add column if not exists source_mime_type text,
  add column if not exists source_file_size bigint,
  add column if not exists source_uploaded_at timestamptz;

comment on column public.studyspace_books.source_storage_path is 'Private Storage path for the founder-imported source manuscript. Never expose this path in learner catalogue responses.';
comment on column public.studyspace_books.source_file_name is 'Original filename of the imported manuscript source.';
comment on column public.studyspace_books.source_mime_type is 'MIME type of the imported manuscript source.';
comment on column public.studyspace_books.source_file_size is 'Original manuscript file size in bytes.';
comment on column public.studyspace_books.source_uploaded_at is 'Timestamp when the original manuscript source was uploaded.';
