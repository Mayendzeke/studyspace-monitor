-- Let learners see the Reading Room catalogue entries while manuscripts remain unpublished.
-- Draft books expose metadata only; chapter RLS continues to require status = 'published'.
alter table public.studyspace_books
  add column if not exists catalog_visible boolean not null default false;

update public.studyspace_books
set catalog_visible = true
where slug in (
  'the-river-remembers',
  'the-lantern-ledger',
  'tiko-and-the-rain-drum',
  'nala-and-the-wind-map'
);

drop policy if exists studyspace_books_learner_read_catalog on public.studyspace_books;
create policy studyspace_books_learner_read_catalog
  on public.studyspace_books
  for select
  to authenticated
  using (
    catalog_visible = true
    and (select is_active_studyspace_learner())
  );

