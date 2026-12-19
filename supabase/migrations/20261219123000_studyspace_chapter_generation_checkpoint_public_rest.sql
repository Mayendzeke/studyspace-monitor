-- Move the server-only generation checkpoint into the standard Data API schema.
-- The table remains inaccessible to anon/authenticated roles and service-role only.
alter table private.studyspace_book_chapter_generation_sessions set schema public;

grant usage on schema public to service_role;
alter table public.studyspace_book_chapter_generation_sessions enable row level security;
revoke all on table public.studyspace_book_chapter_generation_sessions from public, anon, authenticated;
grant all on table public.studyspace_book_chapter_generation_sessions to service_role;
