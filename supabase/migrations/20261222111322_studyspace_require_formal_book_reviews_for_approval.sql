-- Require the latest verified educator decision for both scopes before approval/publication.
-- Existing published books remain untouched; the gate applies only when a book enters
-- approved/published status, not to ordinary reads or edits that leave status unchanged.

create or replace function private.guard_studyspace_book_publication()
returns trigger
language plpgsql
set search_path to ''
as $function$
declare
  v_chapter_count integer;
  v_incomplete_chapters integer;
  v_unpublished_chapters integer;
  v_manuscript_changed boolean;
  v_formal_review_approvals integer := 0;
  v_status_transition boolean := false;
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
    v_status_transition := old.status is distinct from new.status;
  else
    v_status_transition := true;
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

  -- Use the newest review per scope. A later revise/reject decision invalidates
  -- an older approval, so the founder cannot accidentally publish against stale sign-off.
  if new.status in ('approved','published') and v_status_transition then
    select count(*) into v_formal_review_approvals
    from (
      select distinct on (review_scope) review_scope, recommendation
      from public.studyspace_book_editorial_reviews
      where book_id = new.id
        and review_scope in ('manuscript','assessment')
      order by review_scope, reviewed_at desc, created_at desc, id desc
    ) latest
    where latest.recommendation = 'approve';

    if v_formal_review_approvals <> 2 then
      raise exception 'The latest verified educator reviews for both the manuscript and assessment set must recommend approval before this book can be approved or published';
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

comment on function private.guard_studyspace_book_publication() is
  'Protects chapter structure, private answer keys, glossary and siSwati language requirements, and requires the latest verified educator approvals for both manuscript and assessment scopes before status can enter approved or published.';
