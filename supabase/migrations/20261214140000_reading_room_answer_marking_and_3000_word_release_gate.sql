-- Keep Reading Room marking compatible with answer keys stored as JSON strings
-- or {"answer":"..."} objects, while returning learner-readable feedback.
-- Enforce the current Study Space standard at the database publication gate:
-- at least 10 chapters, 3,000 words per chapter, and 30,000 words overall.

create or replace function public.submit_studyspace_book_answer(
  p_question_id uuid,
  p_answer jsonb
)
returns table(
  attempt_id uuid,
  is_correct boolean,
  correct_answer jsonb,
  explanation text,
  attempt_number integer
)
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_user uuid := (select auth.uid());
  v_key jsonb;
  v_accepted jsonb;
  v_expected text;
  v_explanation text;
  v_correct boolean := false;
  v_attempt_id uuid;
  v_attempt_number integer;
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  if p_question_id is null or p_answer is null or octet_length(p_answer::text) > 4096 then
    raise exception 'The submitted answer is invalid';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('book_question_submit', 60, 60);

  if not exists (
    select 1
    from public.studyspace_book_chapter_questions q
    join public.studyspace_book_chapters c on c.id = q.chapter_id
    join public.studyspace_books b on b.id = c.book_id
    join public.profiles p on p.id = v_user
    where q.id = p_question_id
      and q.status = 'published'
      and b.status = 'published'
      and p.education_level = any(b.audience_levels)
      and (cardinality(b.audience_grades) = 0 or p.grade = any(b.audience_grades))
      and extract(year from age((now() at time zone 'Africa/Mbabane')::date, p.date_of_birth)) between b.age_min and b.age_max
  ) then
    raise exception 'This comprehension question is not available to your account';
  end if;

  select k.answer_key, k.accepted_answers, k.explanation
    into v_key, v_accepted, v_explanation
  from private.studyspace_book_question_answer_keys k
  where k.question_id = p_question_id;
  if v_key is null then raise exception 'This question is not ready for marking'; end if;

  -- Reading Room submits the learner's selected/typed answer as a JSON string.
  -- Historical answer keys may be stored as {"answer":"..."} or as a JSON string.
  v_expected := case
    when jsonb_typeof(v_key) = 'object' and jsonb_typeof(v_key->'answer') = 'string'
      then v_key->>'answer'
    when jsonb_typeof(v_key) = 'string'
      then v_key #>> '{}'
    else null
  end;

  v_correct := case
    when v_expected is not null and jsonb_typeof(p_answer) = 'string' then
      lower(btrim(v_expected)) = lower(btrim(p_answer #>> '{}'))
      or exists (
        select 1
        from jsonb_array_elements_text(coalesce(v_accepted, '[]'::jsonb)) accepted(value)
        where lower(btrim(accepted.value)) = lower(btrim(p_answer #>> '{}'))
      )
    when jsonb_typeof(v_key) = 'array' then v_key @> jsonb_build_array(p_answer)
    else v_key = p_answer or coalesce(v_accepted, '[]'::jsonb) @> jsonb_build_array(p_answer)
  end;

  select count(*)::integer + 1 into v_attempt_number
  from public.studyspace_book_question_attempts a
  where a.learner_id = v_user and a.question_id = p_question_id;

  insert into public.studyspace_book_question_attempts (learner_id, question_id, answer, is_correct)
  values (v_user, p_question_id, p_answer, v_correct)
  returning id into v_attempt_id;

  return query
  select v_attempt_id, v_correct,
         case when v_expected is not null then to_jsonb(v_expected) else v_key end,
         coalesce(v_explanation, ''), v_attempt_number;
end;
$function$;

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
      else cardinality(regexp_split_to_array(btrim(c.body), '\\s+'))
      end
    ), 0)::integer,
    count(*) filter (
      where case when nullif(btrim(c.body), '') is null then 0
      else cardinality(regexp_split_to_array(btrim(c.body), '\\s+'))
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
