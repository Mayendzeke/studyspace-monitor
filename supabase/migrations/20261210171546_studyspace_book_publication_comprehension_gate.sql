create or replace function private.guard_studyspace_book_publication()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_chapter_count integer;
  v_incomplete_chapters integer;
  v_unpublished_chapters integer;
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

    select count(*) into v_incomplete_chapters
    from public.studyspace_book_chapters c
    where c.book_id = new.id
      and (
        jsonb_array_length(coalesce(c.glossary, '[]'::jsonb)) < 5
        or (
          select count(*)
          from public.studyspace_book_chapter_questions q
          join private.studyspace_book_question_answer_keys k on k.question_id = q.id
          where q.chapter_id = c.id
        ) <> 6
      );
    if v_incomplete_chapters > 0 then
      raise exception 'Every chapter needs at least five glossary entries and six questions with private answer keys before review or publication';
    end if;
  end if;

  if new.status = 'published' then
    select count(*) into v_unpublished_chapters
    from public.studyspace_book_chapters c
    where c.book_id = new.id
      and (
        select count(*)
        from public.studyspace_book_chapter_questions q
        join private.studyspace_book_question_answer_keys k on k.question_id = q.id
        where q.chapter_id = c.id and q.status = 'published'
      ) <> 6;
    if v_unpublished_chapters > 0 then
      raise exception 'Publish six reviewed comprehension questions in every chapter before publishing the book';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$function$;
