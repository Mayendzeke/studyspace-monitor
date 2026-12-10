-- Require substantial manuscripts before editorial review or publication.
-- A reader page is budgeted at approximately 250 words: 50 pages = 12,500 words.
-- Each chapter must independently provide at least four reader pages.
create or replace function private.guard_studyspace_book_length()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_chapters integer;
  v_total_words integer;
  v_short_chapters integer;
begin
  if new.status not in ('in_review','approved','published') then
    return new;
  end if;

  select
    count(*)::integer,
    coalesce(sum(
      case when nullif(btrim(c.body), '') is null then 0
      else cardinality(regexp_split_to_array(btrim(c.body), '\s+'))
      end
    ), 0)::integer,
    count(*) filter (
      where case when nullif(btrim(c.body), '') is null then 0
      else cardinality(regexp_split_to_array(btrim(c.body), '\s+'))
      end < 1000
    )::integer
  into v_chapters, v_total_words, v_short_chapters
  from public.studyspace_book_chapters c
  where c.book_id = new.id;

  if v_chapters < 10 then
    raise exception 'A manuscript needs at least 10 substantial chapters before editorial review';
  end if;
  if v_short_chapters > 0 then
    raise exception 'Every chapter must contain at least 1,000 words before editorial review';
  end if;
  if v_total_words < 12500 then
    raise exception 'A complete Study Space book must contain at least 12,500 words (approximately 50 reader pages)';
  end if;

  return new;
end;
$function$;

drop trigger if exists studyspace_books_z_length_guard on public.studyspace_books;
create trigger studyspace_books_z_length_guard
before insert or update of status on public.studyspace_books
for each row execute function private.guard_studyspace_book_length();

-- The four short demonstration manuscripts do not meet the full-book standard.
-- Return them to drafts so students are not shown incomplete reading experiences.
update public.studyspace_books
set status = 'draft',
    published_at = null,
    reviewed_by = null,
    reviewed_at = null,
    editorial_notes = concat_ws(E'\n', nullif(editorial_notes,''), 'Returned to draft on 10 Dec 2026: manuscript is below the 50-page / 12,500-word standard and requires substantial chapter expansion and renewed editorial review.')
where status = 'published'
  and id in (
    select b.id
    from public.studyspace_books b
    left join public.studyspace_book_chapters c on c.book_id = b.id
    group by b.id
    having count(c.id) < 10
       or coalesce(sum(case when nullif(btrim(c.body), '') is null then 0 else cardinality(regexp_split_to_array(btrim(c.body), '\s+')) end),0) < 12500
       or coalesce(min(case when nullif(btrim(c.body), '') is null then 0 else cardinality(regexp_split_to_array(btrim(c.body), '\s+')) end),0) < 1000
  );
