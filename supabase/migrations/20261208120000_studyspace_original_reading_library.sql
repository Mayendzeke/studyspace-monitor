-- Study Space original reading library: versioned manuscripts, chapters and learner progress.
-- This migration is intentionally additive. It does not alter existing curriculum/set-text records.

create table if not exists public.studyspace_books (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (char_length(btrim(title)) between 2 and 180),
  author text not null default 'Study Space Editorial',
  language text not null check (language in ('English','siSwati')),
  genre text not null check (char_length(btrim(genre)) between 2 and 80),
  education_level text not null check (char_length(btrim(education_level)) between 2 and 80),
  audience_levels text[] not null default array['Primary'],
  audience_grades text[] not null default '{}',
  age_min integer not null default 9 check (age_min between 9 and 120),
  age_max integer not null default 18 check (age_max between age_min and 120),
  reading_length text not null default 'short' check (reading_length in ('short','medium','long')),
  synopsis text not null default '' check (char_length(synopsis) <= 5000),
  learning_outcomes text[] not null default '{}',
  glossary jsonb not null default '[]'::jsonb check (jsonb_typeof(glossary) = 'array' and pg_column_size(glossary) <= 32768),
  estimated_read_minutes integer not null default 15 check (estimated_read_minutes between 1 and 10000),
  editorial_notes text not null default '' check (char_length(editorial_notes) <= 5000),
  language_review_status text not null default 'not_required' check (language_review_status in ('not_required','pending','approved','rejected')),
  language_reviewer_name text check (language_reviewer_name is null or char_length(btrim(language_reviewer_name)) between 2 and 180),
  language_reviewed_at timestamptz,
  language_review_notes text not null default '' check (char_length(language_review_notes) <= 3000),
  status text not null default 'draft' check (status in ('draft','in_review','approved','published','archived')),
  version integer not null default 1 check (version >= 1),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (cardinality(audience_levels) > 0)
);

create table if not exists public.studyspace_book_chapters (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.studyspace_books(id) on delete cascade,
  chapter_number integer not null check (chapter_number between 1 and 300),
  title text not null check (char_length(btrim(title)) between 1 and 180),
  body text not null check (char_length(btrim(body)) between 1 and 500000),
  word_count integer not null default 0 check (word_count >= 0),
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (book_id, chapter_number)
);


create table if not exists public.studyspace_book_versions (
  id bigint generated always as identity primary key,
  book_id uuid not null references public.studyspace_books(id) on delete cascade,
  version integer not null check (version >= 1),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (book_id, version)
);

create table if not exists public.studyspace_book_progress (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.studyspace_books(id) on delete cascade,
  last_chapter integer not null default 1 check (last_chapter between 1 and 300),
  bookmark_chapter integer check (bookmark_chapter between 1 and 300),
  completed_chapters integer[] not null default '{}',
  updated_at timestamptz not null default now(),
  unique (learner_id, book_id)
);

create table if not exists public.studyspace_book_audit (
  id bigint generated always as identity primary key,
  book_id uuid,
  chapter_id uuid,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('book_created','book_updated','book_status_changed','chapter_created','chapter_updated','chapter_deleted')),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 8192),
  created_at timestamptz not null default now()
);

create index if not exists studyspace_books_status_language_idx on public.studyspace_books(status, language, genre);
create index if not exists studyspace_books_audience_idx on public.studyspace_books using gin(audience_levels);
create index if not exists studyspace_book_chapters_book_order_idx on public.studyspace_book_chapters(book_id, chapter_number);
create index if not exists studyspace_book_versions_book_created_idx on public.studyspace_book_versions(book_id, created_at desc);
create index if not exists studyspace_book_progress_learner_updated_idx on public.studyspace_book_progress(learner_id, updated_at desc);

alter table public.studyspace_books enable row level security;
alter table public.studyspace_book_chapters enable row level security;
alter table public.studyspace_book_versions enable row level security;
alter table public.studyspace_book_progress enable row level security;
alter table public.studyspace_book_audit enable row level security;

drop policy if exists studyspace_books_admin_all on public.studyspace_books;
create policy studyspace_books_admin_all on public.studyspace_books
  for all to authenticated
  using ((select public.is_studyspace_admin()))
  with check ((select public.is_studyspace_admin()));

drop policy if exists studyspace_books_learner_read_published on public.studyspace_books;
create policy studyspace_books_learner_read_published on public.studyspace_books
  for select to authenticated
  using (
    status = 'published'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'learner'
        and p.account_status = 'active'
        and p.education_level = any (studyspace_books.audience_levels)
        and (cardinality(studyspace_books.audience_grades) = 0 or p.grade = any (studyspace_books.audience_grades))
        and coalesce(extract(year from age((now() at time zone 'Africa/Mbabane')::date, p.date_of_birth))::integer, 0)
            between studyspace_books.age_min and studyspace_books.age_max
    )
  );

drop policy if exists studyspace_book_chapters_admin_all on public.studyspace_book_chapters;
create policy studyspace_book_chapters_admin_all on public.studyspace_book_chapters
  for all to authenticated
  using ((select public.is_studyspace_admin()))
  with check ((select public.is_studyspace_admin()));

drop policy if exists studyspace_book_chapters_learner_read_published on public.studyspace_book_chapters;
create policy studyspace_book_chapters_learner_read_published on public.studyspace_book_chapters
  for select to authenticated
  using (
    exists (
      select 1 from public.studyspace_books b
      join public.profiles p on p.id = (select auth.uid())
      where b.id = studyspace_book_chapters.book_id
        and b.status = 'published'
        and p.role = 'learner'
        and p.account_status = 'active'
        and p.education_level = any (b.audience_levels)
        and (cardinality(b.audience_grades) = 0 or p.grade = any (b.audience_grades))
        and coalesce(extract(year from age((now() at time zone 'Africa/Mbabane')::date, p.date_of_birth))::integer, 0)
            between b.age_min and b.age_max
    )
  );

drop policy if exists studyspace_book_versions_admin_read on public.studyspace_book_versions;
create policy studyspace_book_versions_admin_read on public.studyspace_book_versions
  for select to authenticated using ((select public.is_studyspace_admin()));

drop policy if exists studyspace_book_progress_own_select on public.studyspace_book_progress;
create policy studyspace_book_progress_own_select on public.studyspace_book_progress
  for select to authenticated using (learner_id = (select auth.uid()));
drop policy if exists studyspace_book_progress_own_insert on public.studyspace_book_progress;
create policy studyspace_book_progress_own_insert on public.studyspace_book_progress
  for insert to authenticated with check (
    learner_id = (select auth.uid())
    and exists (select 1 from public.studyspace_books b where b.id = book_id and b.status = 'published')
  );
drop policy if exists studyspace_book_progress_own_update on public.studyspace_book_progress;
create policy studyspace_book_progress_own_update on public.studyspace_book_progress
  for update to authenticated
  using (learner_id = (select auth.uid()))
  with check (
    learner_id = (select auth.uid())
    and exists (select 1 from public.studyspace_books b where b.id = book_id and b.status = 'published')
  );

drop policy if exists studyspace_book_audit_admin_read on public.studyspace_book_audit;
create policy studyspace_book_audit_admin_read on public.studyspace_book_audit
  for select to authenticated using ((select public.is_studyspace_admin()));

revoke all on public.studyspace_books, public.studyspace_book_chapters, public.studyspace_book_versions, public.studyspace_book_progress, public.studyspace_book_audit from anon;
revoke all on public.studyspace_books, public.studyspace_book_chapters, public.studyspace_book_versions, public.studyspace_book_progress, public.studyspace_book_audit from authenticated;
grant select, insert, update, delete on public.studyspace_books, public.studyspace_book_chapters to authenticated;
grant select, insert, update on public.studyspace_book_progress to authenticated;
grant select on public.studyspace_book_audit, public.studyspace_book_versions to authenticated;

create or replace function private.snapshot_studyspace_book_before_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_book_id uuid;
  v_book public.studyspace_books%rowtype;
  v_chapters jsonb := '[]'::jsonb;
begin
  if tg_table_name = 'studyspace_books' then
    if tg_op = 'INSERT' then return new; end if;
    v_book_id := old.id;
    v_book := old;
  else
    if tg_op = 'DELETE' then v_book_id := old.book_id; else v_book_id := new.book_id; end if;
    select b.* into v_book from public.studyspace_books b where b.id = v_book_id;
    if not found then
      if tg_op = 'DELETE' then return old; else return new; end if;
    end if;
  end if;

  select coalesce(jsonb_agg(to_jsonb(c) order by c.chapter_number), '[]'::jsonb)
    into v_chapters
  from public.studyspace_book_chapters c
  where c.book_id = v_book_id;

  insert into public.studyspace_book_versions(book_id, version, snapshot, created_by)
  values (
    v_book_id,
    v_book.version,
    jsonb_build_object('book', to_jsonb(v_book), 'chapters', v_chapters),
    auth.uid()
  )
  on conflict (book_id, version) do nothing;

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$function$;

revoke all on function private.snapshot_studyspace_book_before_change() from public, anon, authenticated;
drop trigger if exists studyspace_books_version_snapshot on public.studyspace_books;
create trigger studyspace_books_version_snapshot before update on public.studyspace_books
  for each row execute function private.snapshot_studyspace_book_before_change();
drop trigger if exists studyspace_book_chapters_version_snapshot on public.studyspace_book_chapters;
create trigger studyspace_book_chapters_version_snapshot before insert or update or delete on public.studyspace_book_chapters
  for each row execute function private.snapshot_studyspace_book_before_change();

create or replace function private.audit_studyspace_book_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_book_id uuid;
  v_chapter_id uuid;
  v_action text;
begin
  if tg_table_name = 'studyspace_books' then
    if tg_op = 'DELETE' then v_book_id := old.id; else v_book_id := new.id; end if;
    if tg_op = 'INSERT' then v_action := 'book_created';
    elsif tg_op = 'UPDATE' and old.status is distinct from new.status then v_action := 'book_status_changed';
    else v_action := 'book_updated';
    end if;
  else
    if tg_op = 'DELETE' then
      v_book_id := old.book_id;
      v_chapter_id := old.id;
      v_action := 'chapter_deleted';
    else
      v_book_id := new.book_id;
      v_chapter_id := new.id;
      if tg_op = 'INSERT' then v_action := 'chapter_created'; else v_action := 'chapter_updated'; end if;
    end if;
  end if;
  insert into public.studyspace_book_audit(book_id, chapter_id, actor_id, action)
  values (v_book_id, v_chapter_id, auth.uid(), v_action);
  return null;
end;
$function$;

revoke all on function private.audit_studyspace_book_change() from public, anon, authenticated;
drop trigger if exists studyspace_books_audit on public.studyspace_books;
create trigger studyspace_books_audit after insert or update on public.studyspace_books
  for each row execute function private.audit_studyspace_book_change();
drop trigger if exists studyspace_book_chapters_audit on public.studyspace_book_chapters;
create trigger studyspace_book_chapters_audit after insert or update or delete on public.studyspace_book_chapters
  for each row execute function private.audit_studyspace_book_change();


create or replace function private.guard_studyspace_book_publication()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_chapter_count integer;
  v_manuscript_changed boolean;
begin
  if tg_op = 'UPDATE' then
    v_manuscript_changed :=
      (to_jsonb(new) - array['status','published_at','reviewed_by','reviewed_at','updated_at','version','language_review_status','language_reviewer_name','language_reviewed_at','language_review_notes'])
      is distinct from
      (to_jsonb(old) - array['status','published_at','reviewed_by','reviewed_at','updated_at','version','language_review_status','language_reviewer_name','language_reviewed_at','language_review_notes']);
    if v_manuscript_changed then
      if new.language = 'siSwati' then
        new.language_review_status := 'pending';
        new.language_reviewer_name := null;
        new.language_reviewed_at := null;
        new.language_review_notes := '';
      end if;
      if old.status in ('in_review','approved','published') then
        new.status := 'draft';
        new.published_at := null;
        new.reviewed_by := null;
        new.reviewed_at := null;
        new.version := greatest(new.version, old.version + 1);
      end if;
    end if;
    if new.status = 'approved' and old.status <> 'in_review' then
      raise exception 'Only a manuscript in review can be approved';
    end if;
    if new.status = 'published' and old.status <> 'approved' then
      raise exception 'Only an approved manuscript can be published';
    end if;
  end if;
  if new.language = 'siSwati' then
    if new.language_review_status = 'not_required' then
      new.language_review_status := 'pending';
    end if;
    if new.language_review_status in ('approved','rejected') then
      if nullif(btrim(coalesce(new.language_reviewer_name,'')),'') is null then
        raise exception 'A competent siSwati language reviewer must be named before recording a language review decision';
      end if;
      if tg_op = 'INSERT'
        or old.language_review_status is distinct from new.language_review_status
        or old.language_reviewer_name is distinct from new.language_reviewer_name
        or old.language_review_notes is distinct from new.language_review_notes then
        new.language_reviewed_at := now();
      end if;
    else
      new.language_reviewed_at := null;
      new.language_reviewer_name := null;
    end if;
    if new.status in ('approved','published') and new.language_review_status <> 'approved' then
      raise exception 'siSwati manuscripts require documented language-editor approval before publication approval';
    end if;
  else
    new.language_review_status := 'not_required';
    new.language_reviewer_name := null;
    new.language_reviewed_at := null;
    new.language_review_notes := '';
  end if;

  if new.status in ('in_review','approved','published') then
    select count(*) into v_chapter_count
    from public.studyspace_book_chapters c where c.book_id = new.id;
    if v_chapter_count = 0 then
      raise exception 'A manuscript must contain at least one chapter before review or publication';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$function$;

create or replace function private.bump_studyspace_book_after_chapter_change()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_book_id uuid;
begin
  v_book_id := case when tg_op = 'DELETE' then old.book_id else new.book_id end;
  update public.studyspace_books
     set version = version + 1,
         status = case when status in ('in_review','approved','published') then 'draft' else status end,
         reviewed_by = case when status in ('in_review','approved','published') then null else reviewed_by end,
         reviewed_at = case when status in ('in_review','approved','published') then null else reviewed_at end,
         published_at = case when status in ('in_review','approved','published') then null else published_at end,
         updated_at = now()
   where id = v_book_id;
  return null;
end;
$function$;

revoke all on function private.guard_studyspace_book_publication() from public, anon, authenticated;
revoke all on function private.bump_studyspace_book_after_chapter_change() from public, anon, authenticated;
drop trigger if exists studyspace_books_publication_guard on public.studyspace_books;
create trigger studyspace_books_publication_guard before insert or update on public.studyspace_books
  for each row execute function private.guard_studyspace_book_publication();
drop trigger if exists studyspace_book_chapters_bump_book on public.studyspace_book_chapters;
create trigger studyspace_book_chapters_bump_book after insert or update or delete on public.studyspace_book_chapters
  for each row execute function private.bump_studyspace_book_after_chapter_change();

comment on table public.studyspace_books is 'Original Study Space reading library manuscripts with editorial workflow and education-level eligibility.';
comment on column public.studyspace_books.language_review_status is 'siSwati manuscripts must receive documented competent language-editor approval before book approval or publication.';
comment on column public.studyspace_books.language_reviewer_name is 'Name of the human siSwati language editor who reviewed the original manuscript.';
comment on table public.studyspace_book_versions is 'Immutable pre-change snapshots of book metadata and chapter content for editorial version history.';
comment on table public.studyspace_book_chapters is 'Versioned chapter content for original Study Space books.';
comment on table public.studyspace_book_progress is 'Per-learner reading progress and bookmarks.';
