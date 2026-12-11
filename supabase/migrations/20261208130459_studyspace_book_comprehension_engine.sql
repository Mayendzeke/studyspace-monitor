-- Chapter-level vocabulary and comprehension for English reading and siSwati revision.
-- Public question prompts never contain answer keys. Keys and explanations stay in private schema.
alter table public.studyspace_book_chapters
  add column if not exists glossary jsonb not null default '[]'::jsonb;

alter table public.studyspace_book_chapters
  add constraint studyspace_book_chapters_glossary_array
  check (jsonb_typeof(glossary) = 'array');

create table public.studyspace_book_chapter_questions (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.studyspace_book_chapters(id) on delete cascade,
  question_type text not null check (question_type in ('multiple_choice','short_answer','true_false','fill_blank','matching')),
  prompt text not null check (length(btrim(prompt)) between 3 and 2000),
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  constraint studyspace_book_questions_choice_options check (question_type <> 'multiple_choice' or jsonb_array_length(options) >= 2),
  language text not null default 'English' check (language in ('English','siSwati')),
  skill text not null default 'literal' check (skill in ('literal','inferential','vocabulary','critical_thinking','grammar','sequence')),
  difficulty text not null default 'medium' check (difficulty in ('easy','medium','hard')),
  sort_order integer not null default 0 check (sort_order >= 0),
  status text not null default 'draft' check (status in ('draft','published')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (chapter_id, sort_order)
);

create index studyspace_book_questions_chapter_status_order_idx
  on public.studyspace_book_chapter_questions(chapter_id, status, sort_order);
create index studyspace_book_questions_created_by_idx
  on public.studyspace_book_chapter_questions(created_by) where created_by is not null;

create table private.studyspace_book_question_answer_keys (
  question_id uuid primary key references public.studyspace_book_chapter_questions(id) on delete cascade,
  answer_key jsonb not null,
  accepted_answers jsonb not null default '[]'::jsonb check (jsonb_typeof(accepted_answers) = 'array'),
  explanation text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table private.studyspace_book_question_answer_keys enable row level security;
revoke all on private.studyspace_book_question_answer_keys from public, anon, authenticated;

create or replace function private.enforce_studyspace_gamification_rate_limit(
  p_action_key text,
  p_limit integer,
  p_window_seconds integer default 60
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth, private, pg_temp
as $function$
declare
  v_learner_id uuid := (select auth.uid());
  v_now timestamptz := clock_timestamp();
  v_window_started_at timestamptz;
  v_request_count integer;
begin
  if v_learner_id is null then raise exception 'Authentication is required'; end if;
  if p_action_key is null or p_action_key not in (
    'game_start', 'game_submit', 'game_guess', 'leaderboard_read',
    'badge_read', 'progress_read', 'book_question_submit'
  ) then raise exception 'Invalid gamification rate-limit action'; end if;
  if p_limit is null or p_limit < 1 or p_limit > 60
     or p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 3600 then
    raise exception 'Invalid gamification rate-limit configuration';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = v_learner_id and p.role = 'learner' and p.account_status = 'active'
  ) then raise exception 'An active learner account is required'; end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_learner_id::text || ':' || p_action_key, 0)
  );
  select r.window_started_at, r.request_count into v_window_started_at, v_request_count
  from private.studyspace_gamification_rate_limits r
  where r.learner_id = v_learner_id and r.action_key = p_action_key
  for update;

  if not found then
    insert into private.studyspace_gamification_rate_limits(learner_id,action_key,window_started_at,request_count)
    values(v_learner_id,p_action_key,v_now,1);
    return;
  end if;
  if v_window_started_at <= v_now - pg_catalog.make_interval(secs => p_window_seconds) then
    update private.studyspace_gamification_rate_limits
    set window_started_at=v_now,request_count=1,updated_at=v_now
    where learner_id=v_learner_id and action_key=p_action_key;
    return;
  end if;
  if v_request_count >= p_limit then
    raise exception using errcode='P0001',message='Too many requests. Please wait before trying again.';
  end if;
  update private.studyspace_gamification_rate_limits
  set request_count=request_count+1,updated_at=v_now
  where learner_id=v_learner_id and action_key=p_action_key;
end;
$function$;

create table public.studyspace_book_question_attempts (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles(id) on delete cascade,
  question_id uuid not null references public.studyspace_book_chapter_questions(id) on delete cascade,
  answer jsonb not null,
  is_correct boolean not null,
  submitted_at timestamptz not null default now()
);
create index studyspace_book_attempts_learner_question_time_idx
  on public.studyspace_book_question_attempts(learner_id, question_id, submitted_at desc);
create index studyspace_book_attempts_question_idx
  on public.studyspace_book_question_attempts(question_id);

alter table public.studyspace_book_chapter_questions enable row level security;
alter table public.studyspace_book_question_attempts enable row level security;

grant select, insert, update, delete on public.studyspace_book_chapter_questions to authenticated;
grant select on public.studyspace_book_question_attempts to authenticated;

create policy studyspace_book_questions_admin_all
  on public.studyspace_book_chapter_questions
  for all to authenticated
  using ((select public.is_studyspace_admin()))
  with check ((select public.is_studyspace_admin()));

create policy studyspace_book_questions_active_learner_read
  on public.studyspace_book_chapter_questions
  for select to authenticated
  using (
    status = 'published'
    and (select public.is_active_studyspace_learner())
    and exists (
      select 1
      from public.studyspace_book_chapters c
      join public.studyspace_books b on b.id = c.book_id
      join public.profiles p on p.id = (select auth.uid())
      where c.id = studyspace_book_chapter_questions.chapter_id
        and b.status = 'published'
        and p.education_level = any(b.audience_levels)
        and (cardinality(b.audience_grades) = 0 or p.grade = any(b.audience_grades))
        and extract(year from age((now() at time zone 'Africa/Mbabane')::date, p.date_of_birth)) between b.age_min and b.age_max
    )
  );

create policy studyspace_book_attempts_learner_read
  on public.studyspace_book_question_attempts
  for select to authenticated
  using (learner_id = (select auth.uid()));

create policy studyspace_book_attempts_admin_read
  on public.studyspace_book_question_attempts
  for select to authenticated
  using ((select public.is_studyspace_admin()));

-- Existing learner book access is tightened to the same active subscription/trial gate
-- used by other learner-only services.
drop policy if exists studyspace_books_learner_read_published on public.studyspace_books;
create policy studyspace_books_learner_read_published
  on public.studyspace_books
  for select to authenticated
  using (
    status = 'published'
    and (select public.is_active_studyspace_learner())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.education_level = any(studyspace_books.audience_levels)
        and (cardinality(studyspace_books.audience_grades) = 0 or p.grade = any(studyspace_books.audience_grades))
        and extract(year from age((now() at time zone 'Africa/Mbabane')::date, p.date_of_birth)) between studyspace_books.age_min and studyspace_books.age_max
    )
  );

drop policy if exists studyspace_book_chapters_learner_read_published on public.studyspace_book_chapters;
create policy studyspace_book_chapters_learner_read_published
  on public.studyspace_book_chapters
  for select to authenticated
  using (
    (select public.is_active_studyspace_learner())
    and exists (
      select 1
      from public.studyspace_books b
      join public.profiles p on p.id = (select auth.uid())
      where b.id = studyspace_book_chapters.book_id
        and b.status = 'published'
        and p.education_level = any(b.audience_levels)
        and (cardinality(b.audience_grades) = 0 or p.grade = any(b.audience_grades))
        and extract(year from age((now() at time zone 'Africa/Mbabane')::date, p.date_of_birth)) between b.age_min and b.age_max
    )
  );

create or replace function private.require_book_question_answer_key_before_publish()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
begin
  if new.status = 'published'
     and (tg_op = 'INSERT' or old.status is distinct from 'published')
     and not exists (
       select 1 from private.studyspace_book_question_answer_keys k
       where k.question_id = new.id
     ) then
    raise exception 'Save a private answer key before publishing this comprehension question';
  end if;
  return new;
end;
$function$;

create trigger studyspace_book_question_answer_key_required
before insert or update of status on public.studyspace_book_chapter_questions
for each row execute function private.require_book_question_answer_key_before_publish();

create or replace function public.save_studyspace_book_question_answer_key(
  p_question_id uuid,
  p_answer_key jsonb,
  p_explanation text default '',
  p_accepted_answers jsonb default '[]'::jsonb
)
returns void
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user uuid := (select auth.uid());
  v_status text;
begin
  if v_user is null or not public.is_studyspace_admin() then
    raise exception 'An MFA-verified Study Space administrator is required';
  end if;
  if p_question_id is null or p_answer_key is null
     or octet_length(p_answer_key::text) > 4096
     or p_accepted_answers is null
     or jsonb_typeof(p_accepted_answers) <> 'array'
     or octet_length(p_accepted_answers::text) > 4096 then
    raise exception 'The answer key is invalid';
  end if;
  select q.status into v_status
  from public.studyspace_book_chapter_questions q
  where q.id = p_question_id;
  if not found then raise exception 'The chapter question does not exist'; end if;
  if v_status = 'published' then
    raise exception 'Unpublish the question before changing its answer key';
  end if;

  insert into private.studyspace_book_question_answer_keys (
    question_id, answer_key, accepted_answers, explanation, created_by, updated_by, updated_at
  ) values (
    p_question_id, p_answer_key, p_accepted_answers, coalesce(p_explanation, ''), v_user, v_user, clock_timestamp()
  )
  on conflict (question_id) do update set
    answer_key = excluded.answer_key,
    accepted_answers = excluded.accepted_answers,
    explanation = excluded.explanation,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at;
end;
$function$;

create or replace function public.submit_studyspace_book_answer(
  p_question_id uuid,
  p_answer jsonb
)
returns table (
  attempt_id uuid,
  is_correct boolean,
  correct_answer jsonb,
  explanation text,
  attempt_number integer
)
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user uuid := (select auth.uid());
  v_key jsonb;
  v_accepted jsonb;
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

  v_correct := case
    when jsonb_typeof(v_key) = 'array' then v_key @> jsonb_build_array(p_answer)
    when jsonb_typeof(v_key) = 'string' and jsonb_typeof(p_answer) = 'string'
      then lower(btrim(v_key #>> '{}')) = lower(btrim(p_answer #>> '{}'))
        or v_accepted @> jsonb_build_array(p_answer)
    else v_key = p_answer or v_accepted @> jsonb_build_array(p_answer)
  end;

  select count(*)::integer + 1 into v_attempt_number
  from public.studyspace_book_question_attempts a
  where a.learner_id = v_user and a.question_id = p_question_id;

  insert into public.studyspace_book_question_attempts (learner_id, question_id, answer, is_correct)
  values (v_user, p_question_id, p_answer, v_correct)
  returning id into v_attempt_id;

  return query select v_attempt_id, v_correct, v_key, coalesce(v_explanation, ''), v_attempt_number;
end;
$function$;

revoke all on function public.save_studyspace_book_question_answer_key(uuid, jsonb, text, jsonb) from public, anon;
grant execute on function public.save_studyspace_book_question_answer_key(uuid, jsonb, text, jsonb) to authenticated;
revoke all on function public.submit_studyspace_book_answer(uuid, jsonb) from public, anon;
grant execute on function public.submit_studyspace_book_answer(uuid, jsonb) to authenticated;

comment on table public.studyspace_book_chapter_questions is 'Published chapter comprehension and language revision prompts; answer keys are stored separately in private schema.';
comment on table private.studyspace_book_question_answer_keys is 'Private answer keys and explanations for Study Space reading comprehension questions.';
comment on table public.studyspace_book_question_attempts is 'Learner-owned attempts for chapter comprehension and language revision; no XP is awarded.';
