-- Founder-only private document store. Document bodies are seeded directly into
-- the production database and are deliberately not committed to this public repo.
create table public.studyspace_monitor_documents (
  id text primary key,
  title text not null,
  description text not null,
  category text not null,
  version_label text not null,
  file_name text not null unique,
  mime_type text not null,
  status text not null check (status in ('draft', 'unverified', 'template')),
  body text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index studyspace_monitor_documents_sort_idx
  on public.studyspace_monitor_documents (sort_order, title);

alter table public.studyspace_monitor_documents enable row level security;
alter table public.studyspace_monitor_documents force row level security;

revoke all on table public.studyspace_monitor_documents from public, anon, authenticated;
grant select on table public.studyspace_monitor_documents to authenticated;

create policy studyspace_monitor_documents_founder_read
on public.studyspace_monitor_documents
for select
to authenticated
using (
  (select auth.jwt() ->> 'aal') = 'aal2'
  and (select public.main_is_founder())
);

comment on table public.studyspace_monitor_documents is
  'Private Founder working documents. Browser reads require active Founder role and AAL2; browser writes are not granted.';
