-- Correct the regex used by the Reading Room manuscript publication gate.
-- POSIX character classes avoid SQL-string backslash escaping ambiguity.

create or replace function private.guard_studyspace_book_length()
returns trigger
language plpgsql
security definer
set search_path to ''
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
      else cardinality(regexp_split_to_array(btrim(c.body), '[[:space:]]+'))
      end
    ), 0)::integer,
    count(*) filter (
      where case when nullif(btrim(c.body), '') is null then 0
      else cardinality(regexp_split_to_array(btrim(c.body), '[[:space:]]+'))
      end < 3000
    )::integer
  into v_chapters, v_total_words, v_short_chapters
  from public.studyspace_book_chapters c
  where c.book_id = new.id;

  if v_chapters < 10 then
    raise exception 'A manuscript needs at least 10 chapters before editorial review';
  end if;
  if v_short_chapters > 0 then
    raise exception 'Every chapter must contain at least 3,000 words before editorial review';
  end if;
  if v_total_words < 30000 then
    raise exception 'A complete Study Space book must contain at least 30,000 words';
  end if;

  return new;
end;
$function$;
