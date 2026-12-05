-- Study Space: educator-controlled game content and approval workflow.
-- Answer keys remain in private.studyspace_game_answer_keys and are never
-- readable by the Student client. The old exposed starter bank is not restored.

begin;

-- Bootstrap the private store if a prior preview applied an older 20004.
create table if not exists private.studyspace_game_answer_keys (
  question_id uuid primary key references public.studyspace_game_questions(id) on delete cascade,
  answer_key jsonb not null check (jsonb_typeof(answer_key) <> 'null' and octet_length(answer_key::text) <= 2048),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);
alter table private.studyspace_game_answer_keys enable row level security;
revoke all on table private.studyspace_game_answer_keys from public, anon, authenticated, service_role;

-- Drop any legacy public answer column. Never copy the compromised values.
alter table public.studyspace_game_questions drop column if exists answer_key;


alter table public.studyspace_game_questions
  add column if not exists subject text not null default 'General',
  add column if not exists skill text not null default 'General practice',
  add column if not exists difficulty text not null default 'varied',
  add column if not exists approval_status text not null default 'draft',
  add column if not exists created_by uuid references auth.users(id),
  add column if not exists updated_by uuid references auth.users(id),
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by uuid references auth.users(id);

alter table public.studyspace_game_questions
  drop constraint if exists studyspace_game_questions_no_answer_material_check;
alter table public.studyspace_game_questions
  add constraint studyspace_game_questions_no_answer_material_check
  check (not (
    challenge @? '$.**.answer_key'
    or challenge @? '$.**.answerKey'
    or challenge @? '$.**.answer'
    or challenge @? '$.**.correct_answer'
    or challenge @? '$.**.correctAnswer'
    or challenge @? '$.**.expected_answer'
    or challenge @? '$.**.expectedAnswer'
    or challenge @? '$.**.accepted_answers'
    or challenge @? '$.**.acceptedAnswers'
    or challenge @? '$.**.correct_choice'
    or challenge @? '$.**.correct_option'
    or challenge @? '$.**.correctOption'
    or challenge @? '$.**.answer_value'
    or challenge @? '$.**.answerValue'
    or challenge @? '$.**.valid_answer'
    or challenge @? '$.**.validAnswer'
    or challenge @? '$.**.solution'
    or challenge @? '$.**.marking_scheme'
    or challenge @? '$.**.correctChoice'
    or challenge @? '$.**.correct_option'
    or challenge @? '$.**.correctOption'
    or challenge @? '$.**.correct_index'
    or challenge @? '$.**.correctIndex'
    or challenge @? '$.**.is_correct'
    or challenge @? '$.**.isCorrect'
    or challenge @? '$.**.solution'
  )) not valid;

alter table public.studyspace_game_questions
  drop constraint if exists studyspace_game_questions_approval_status_check;
alter table public.studyspace_game_questions
  add constraint studyspace_game_questions_approval_status_check
  check (approval_status in ('draft','in_review','changes_requested','approved','rejected','retired'));
alter table public.studyspace_game_questions
  drop constraint if exists studyspace_game_questions_difficulty_check;
alter table public.studyspace_game_questions
  add constraint studyspace_game_questions_difficulty_check
  check (difficulty in ('foundation','developing','proficient','advanced','varied'));
alter table public.studyspace_game_questions
  drop constraint if exists studyspace_game_questions_subject_check;
alter table public.studyspace_game_questions
  add constraint studyspace_game_questions_subject_check
  check (char_length(btrim(subject)) between 2 and 80);
alter table public.studyspace_game_questions
  drop constraint if exists studyspace_game_questions_skill_check;
alter table public.studyspace_game_questions
  add constraint studyspace_game_questions_skill_check
  check (char_length(btrim(skill)) between 2 and 120);
alter table public.studyspace_game_questions
  drop constraint if exists studyspace_game_questions_source_reference_check;
alter table public.studyspace_game_questions
  add constraint studyspace_game_questions_source_reference_check
  check (char_length(btrim(source_reference)) between 3 and 500);

create table if not exists public.studyspace_educator_reviewers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  email text not null check (email = lower(btrim(email)) and position('@' in email) > 1 and position('.' in split_part(email,'@',2)) > 1 and email not like '% %'),
  affiliation text not null default '' check (char_length(affiliation) <= 160),
  professional_title text not null default '' check (char_length(professional_title) <= 120),
  subjects text[] not null default '{}',
  age_ranges text[] not null default '{}',
  minimum_age integer not null default 9 check (minimum_age between 9 and 120),
  maximum_age integer not null default 17 check (maximum_age between minimum_age and 120),
  status text not null default 'pending' check (status in ('pending','verified','suspended')),
  verification_notes text not null default '' check (char_length(verification_notes) <= 2000),
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  constraint studyspace_educator_reviewer_verification_check check (
    status <> 'verified' or (verified_by is not null and verified_at is not null
      and char_length(btrim(verification_notes)) >= 10 and cardinality(subjects) > 0)
  ),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (email)
);

create table if not exists public.studyspace_game_content_reviews (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.studyspace_game_questions(id) on delete cascade,
  reviewer_id uuid not null references public.studyspace_educator_reviewers(id) on delete restrict,
  reviewer_name_snapshot text not null check (char_length(btrim(reviewer_name_snapshot)) between 2 and 120),
  subject text not null,
  minimum_age integer not null check (minimum_age between 9 and 120),
  maximum_age integer not null check (maximum_age between minimum_age and 120),
  factual_accuracy text not null default '' check (char_length(btrim(factual_accuracy)) between 3 and 3000),
  clarity_and_ambiguity text not null default '' check (char_length(btrim(clarity_and_ambiguity)) between 3 and 3000),
  language_and_grammar text not null default '' check (char_length(btrim(language_and_grammar)) between 3 and 3000),
  age_appropriateness text not null default '' check (char_length(btrim(age_appropriateness)) between 3 and 3000),
  difficulty_fit text not null default '' check (char_length(btrim(difficulty_fit)) between 3 and 3000),
  source_quality text not null default '' check (char_length(btrim(source_quality)) between 3 and 3000),
  accessibility text not null default '' check (char_length(btrim(accessibility)) between 3 and 3000),
  corrections text not null default '' check (char_length(btrim(corrections)) between 3 and 5000),
  review_evidence_reference text not null default '' check (char_length(btrim(review_evidence_reference)) between 3 and 2000),
  recommendation text not null check (recommendation in ('approve','revise','reject')),
  review_status text not null default 'submitted' check (review_status in ('submitted','accepted','superseded')),
  reviewed_at timestamptz not null default now(),
  recorded_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.studyspace_game_content_reviews
  add column if not exists review_evidence_reference text not null default '';
alter table public.studyspace_game_content_reviews
  alter column review_evidence_reference drop default;
alter table public.studyspace_game_content_reviews
  drop constraint if exists studyspace_game_content_reviews_review_evidence_reference_check;
alter table public.studyspace_game_content_reviews
  add constraint studyspace_game_content_reviews_review_evidence_reference_check
  check (char_length(btrim(review_evidence_reference)) between 8 and 2000);

create index if not exists studyspace_game_content_reviews_question_idx
  on public.studyspace_game_content_reviews(question_id, reviewed_at desc);
create index if not exists studyspace_educator_reviewers_status_idx
  on public.studyspace_educator_reviewers(status, created_at desc);

create table if not exists public.studyspace_game_content_audit (
  id bigint generated always as identity primary key,
  question_id uuid references public.studyspace_game_questions(id) on delete set null,
  review_id uuid references public.studyspace_game_content_reviews(id) on delete set null,
  actor_id uuid references auth.users(id),
  action text not null check (action in ('reviewer_created','reviewer_verified','reviewer_suspended','question_created','question_updated','question_submitted','review_recorded','question_approved','question_rejected','question_changes_requested','question_retired','answer_key_saved')),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 8192),
  created_at timestamptz not null default now()
);

-- Append-only audit entries for draft creation, prompt changes and educator reviews.
create or replace function private.audit_studyspace_game_content_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  if TG_TABLE_NAME = 'studyspace_game_questions' then
    if TG_OP = 'INSERT' then
      insert into public.studyspace_game_content_audit(question_id,actor_id,action,details)
      values(new.id,auth.uid(),'question_created',
        jsonb_build_object('game_key',new.game_key,'subject',new.subject,'skill',new.skill));
    elsif row(old.game_key,old.challenge,old.subject,old.skill,old.difficulty,old.min_age,old.max_age,old.source_reference)
       is distinct from row(new.game_key,new.challenge,new.subject,new.skill,new.difficulty,new.min_age,new.max_age,new.source_reference) then
      insert into public.studyspace_game_content_audit(question_id,actor_id,action,details)
      values(new.id,auth.uid(),'question_updated',
        jsonb_build_object('game_key',new.game_key,'subject',new.subject,'skill',new.skill));
    end if;
  elsif TG_TABLE_NAME = 'studyspace_game_content_reviews' then
    insert into public.studyspace_game_content_audit(question_id,review_id,actor_id,action,details)
    values(new.question_id,new.id,auth.uid(),'review_recorded',
      jsonb_build_object('reviewer_id',new.reviewer_id,'recommendation',new.recommendation,
        'evidence_reference_present',true));
  elsif TG_TABLE_NAME = 'studyspace_educator_reviewers' and TG_OP = 'INSERT' then
    insert into public.studyspace_game_content_audit(actor_id,action,details)
    values(auth.uid(),'reviewer_created',
      jsonb_build_object('reviewer_id',new.id,'subjects',new.subjects));
  end if;
  return new;
end;
$function$;

drop trigger if exists studyspace_game_questions_audit on public.studyspace_game_questions;
create trigger studyspace_game_questions_audit
after insert or update on public.studyspace_game_questions
for each row execute function private.audit_studyspace_game_content_change();

drop trigger if exists studyspace_game_reviews_audit on public.studyspace_game_content_reviews;
create trigger studyspace_game_reviews_audit
after insert on public.studyspace_game_content_reviews
for each row execute function private.audit_studyspace_game_content_change();

drop trigger if exists studyspace_educator_reviewers_audit on public.studyspace_educator_reviewers;
create trigger studyspace_educator_reviewers_audit
after insert on public.studyspace_educator_reviewers
for each row execute function private.audit_studyspace_game_content_change();

alter table public.studyspace_educator_reviewers enable row level security;
alter table public.studyspace_game_content_reviews enable row level security;
alter table public.studyspace_game_content_audit enable row level security;
revoke all on function private.audit_studyspace_game_content_change() from public, anon, authenticated;

-- Draft content defaults closed. Clients may edit prompt metadata, but may not
-- publish, activate, delete or alter workflow status directly.
create table if not exists private.studyspace_game_bank_retirement_state (
  retirement_key text primary key check (retirement_key = 'public-starter-bank-retired-v1'),
  retired_question_count integer not null,
  deleted_private_answer_count integer not null,
  retired_at timestamptz not null default now()
);
alter table private.studyspace_game_bank_retirement_state enable row level security;
revoke all on table private.studyspace_game_bank_retirement_state from public, anon, authenticated, service_role;

do $retire_compromised_bank$
declare
  v_retired integer := 0;
  v_deleted integer := 0;
begin
  if not exists (
    select 1 from private.studyspace_game_bank_retirement_state
    where retirement_key = 'public-starter-bank-retired-v1'
  ) then
    update public.studyspace_game_questions
    set approval_status='retired', is_active=false, needs_educator_review=true,
        challenge=jsonb_build_object('retired_content_scrubbed',true);
    get diagnostics v_retired = row_count;
    delete from private.studyspace_game_answer_keys;
    get diagnostics v_deleted = row_count;
    insert into private.studyspace_game_bank_retirement_state(
      retirement_key, retired_question_count, deleted_private_answer_count
    ) values ('public-starter-bank-retired-v1', v_retired, v_deleted);
  end if;
end;
$retire_compromised_bank$;

alter table public.studyspace_game_questions validate constraint studyspace_game_questions_no_answer_material_check;

alter table public.studyspace_game_questions
  alter column approval_status set default 'draft',
  alter column is_active set default false,
  alter column needs_educator_review set default true;

revoke all on public.studyspace_game_questions from public, anon, authenticated, service_role;
grant select on public.studyspace_game_questions to authenticated;
grant insert (game_key, challenge, max_points, content_language, min_age, max_age, source_reference, subject, skill, difficulty)
  on public.studyspace_game_questions to authenticated;
grant update (game_key, challenge, max_points, content_language, min_age, max_age, source_reference, subject, skill, difficulty)
  on public.studyspace_game_questions to authenticated;

drop policy if exists "studyspace game questions admin mfa read" on public.studyspace_game_questions;
create policy "studyspace game questions admin mfa read"
  on public.studyspace_game_questions for select to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin' and p.account_status = 'active'
      and (auth.jwt() ->> 'aal') = 'aal2'
  ));
drop policy if exists "studyspace game questions admin mfa insert drafts" on public.studyspace_game_questions;
create policy "studyspace game questions admin mfa insert drafts"
  on public.studyspace_game_questions for insert to authenticated
  with check (
    approval_status = 'draft' and is_active = false and needs_educator_review = true
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin' and p.account_status = 'active'
        and (auth.jwt() ->> 'aal') = 'aal2'
    )
  );
drop policy if exists "studyspace game questions admin mfa edit drafts" on public.studyspace_game_questions;
create policy "studyspace game questions admin mfa edit drafts"
  on public.studyspace_game_questions for update to authenticated
  using (
    approval_status in ('draft','in_review','changes_requested')
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin' and p.account_status = 'active'
        and (auth.jwt() ->> 'aal') = 'aal2'
    )
  )
  with check (
    approval_status in ('draft','in_review','changes_requested') and is_active = false
    and needs_educator_review = true
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin' and p.account_status = 'active'
        and (auth.jwt() ->> 'aal') = 'aal2'
    )
  );

revoke all on public.studyspace_educator_reviewers from public, anon, authenticated, service_role;
revoke all on public.studyspace_game_content_reviews from public, anon, authenticated, service_role;
revoke all on public.studyspace_game_content_audit from public, anon, authenticated, service_role;
grant select on public.studyspace_educator_reviewers to authenticated;
grant insert (full_name,email,affiliation,professional_title,subjects,age_ranges,minimum_age,maximum_age,verification_notes)
  on public.studyspace_educator_reviewers to authenticated;
grant select on public.studyspace_game_content_reviews to authenticated;
grant insert (question_id,reviewer_id,reviewer_name_snapshot,subject,minimum_age,maximum_age,
  factual_accuracy,clarity_and_ambiguity,language_and_grammar,age_appropriateness,
  difficulty_fit,source_quality,accessibility,corrections,review_evidence_reference,recommendation)
  on public.studyspace_game_content_reviews to authenticated;
grant select on public.studyspace_game_content_audit to authenticated;

drop policy if exists "studyspace educators admin mfa read" on public.studyspace_educator_reviewers;
create policy "studyspace educators admin mfa read"
  on public.studyspace_educator_reviewers for select to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin' and p.account_status = 'active'
      and (auth.jwt() ->> 'aal') = 'aal2'
  ));
drop policy if exists "studyspace educators admin mfa create pending" on public.studyspace_educator_reviewers;
create policy "studyspace educators admin mfa create pending"
  on public.studyspace_educator_reviewers for insert to authenticated
  with check (status = 'pending' and verified_by is null and verified_at is null
    and created_by = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin' and p.account_status = 'active'
        and (auth.jwt() ->> 'aal') = 'aal2'
    ));
drop policy if exists "studyspace content reviews admin mfa read" on public.studyspace_game_content_reviews;
create policy "studyspace content reviews admin mfa read"
  on public.studyspace_game_content_reviews for select to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin' and p.account_status = 'active'
      and (auth.jwt() ->> 'aal') = 'aal2'
  ));
drop policy if exists "studyspace content reviews verified reviewer scope" on public.studyspace_game_content_reviews;
create policy "studyspace content reviews verified reviewer scope"
  on public.studyspace_game_content_reviews for insert to authenticated
  with check (
    recorded_by = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin' and p.account_status = 'active'
        and (auth.jwt() ->> 'aal') = 'aal2'
    )
    and exists (
      select 1 from public.studyspace_educator_reviewers r
      join public.studyspace_game_questions q on q.id = question_id
      where r.id = reviewer_id and r.status = 'verified'
        and r.subjects @> array[studyspace_game_content_reviews.subject]
        and q.subject = studyspace_game_content_reviews.subject
        and q.min_age >= studyspace_game_content_reviews.minimum_age
        and q.max_age <= studyspace_game_content_reviews.maximum_age
        and studyspace_game_content_reviews.minimum_age >= r.minimum_age
        and studyspace_game_content_reviews.maximum_age <= r.maximum_age
    )
  );
drop policy if exists "studyspace content audit admin mfa read" on public.studyspace_game_content_audit;
create policy "studyspace content audit admin mfa read"
  on public.studyspace_game_content_audit for select to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin' and p.account_status = 'active'
      and (auth.jwt() ->> 'aal') = 'aal2'
  ));

-- No client-readable answer-key endpoint exists. This function accepts a key
-- only from an authenticated, active MFA-verified administrator and never
-- returns key material.
create or replace function public.save_studyspace_game_answer_key(
  p_question_id uuid,
  p_answer_key jsonb
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.account_status = 'active'
      and (auth.jwt() ->> 'aal') = 'aal2'
  ) then
    raise exception 'Active MFA-verified administrator access is required';
  end if;
  if p_question_id is null or p_answer_key is null
     or octet_length(p_answer_key::text) > 2048
     or jsonb_typeof(p_answer_key) not in ('string','number','array','object','boolean') then
    raise exception 'A valid answer key is required';
  end if;
  if not exists (
    select 1 from public.studyspace_game_questions q
    where q.id = p_question_id and q.approval_status in ('draft','changes_requested')
  ) then
    raise exception 'Answer keys can only be set for draft or in-review questions';
  end if;
  insert into private.studyspace_game_answer_keys(question_id, answer_key, created_by)
  values (p_question_id, p_answer_key, auth.uid())
  on conflict (question_id) do update
    set answer_key = excluded.answer_key,
        created_at = now(),
        created_by = auth.uid();
  insert into public.studyspace_game_content_audit(question_id, actor_id, action, details)
  values (p_question_id, auth.uid(), 'answer_key_saved', jsonb_build_object('answer_key_present', true));
  return true;
end;
$function$;
revoke all on function public.save_studyspace_game_answer_key(uuid,jsonb) from public, anon;
grant execute on function public.save_studyspace_game_answer_key(uuid,jsonb) to authenticated;

create or replace function public.submit_studyspace_game_question_for_review(p_question_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id=auth.uid() and p.role='admin' and p.account_status='active'
      and (auth.jwt() ->> 'aal')='aal2'
  ) then raise exception 'Active MFA-verified administrator access is required'; end if;
  if not exists (
    select 1 from private.studyspace_game_answer_keys k
    where k.question_id=p_question_id
  ) then raise exception 'A private answer key is required before educator review'; end if;
  update public.studyspace_game_questions
  set approval_status='in_review', is_active=false, needs_educator_review=true,
      updated_at=now(), updated_by=auth.uid()
  where id=p_question_id and approval_status in ('draft','in_review','changes_requested','approved');
  if not found then raise exception 'Question is not eligible for educator review'; end if;
  update public.studyspace_game_content_reviews
  set review_status='superseded'
  where question_id=p_question_id and review_status='submitted';
  insert into public.studyspace_game_content_audit(question_id,actor_id,action,details)
  values(p_question_id,auth.uid(),'question_submitted',jsonb_build_object('review_evidence_pending',true));
  return true;
end;
$function$;
revoke all on function public.submit_studyspace_game_question_for_review(uuid) from public, anon;
grant execute on function public.submit_studyspace_game_question_for_review(uuid) to authenticated;

create or replace function public.approve_studyspace_game_question(
  p_question_id uuid,
  p_review_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_reviewer_status text;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.account_status = 'active'
      and (auth.jwt() ->> 'aal') = 'aal2'
  ) then
    raise exception 'Active MFA-verified administrator access is required';
  end if;
  select r.status into v_reviewer_status
  from public.studyspace_game_content_reviews cr
  join public.studyspace_educator_reviewers r on r.id = cr.reviewer_id
  where cr.id = p_review_id and cr.question_id = p_question_id
    and cr.recommendation = 'approve' and cr.review_status = 'submitted'
    and cr.reviewer_name_snapshot = r.full_name
    and exists (select 1 from public.studyspace_game_questions q where q.id=cr.question_id and q.approval_status='in_review')
    and char_length(btrim(cr.review_evidence_reference)) >= 3
    and exists (
      select 1 from public.studyspace_game_questions q
      where q.id = cr.question_id
        and cr.subject = q.subject
        and cr.minimum_age = q.min_age and cr.maximum_age = q.max_age
        and r.subjects @> array[q.subject]
        and q.min_age >= r.minimum_age and q.max_age <= r.maximum_age
    );
  if v_reviewer_status is distinct from 'verified' then
    raise exception 'A verified educator approval is required before publication';
  end if;
  if not exists (select 1 from private.studyspace_game_answer_keys k where k.question_id = p_question_id) then
    raise exception 'A private answer key must be configured before publication';
  end if;
  update public.studyspace_game_questions
  set approval_status = 'approved',
      needs_educator_review = false,
      is_active = true,
      approved_at = now(),
      approved_by = auth.uid(),
      updated_by = auth.uid(),
      updated_at = now()
  where id = p_question_id and approval_status = 'in_review';
  if not found then
    raise exception 'Question is not eligible for approval';
  end if;
  update public.studyspace_game_content_reviews
  set review_status = 'accepted'
  where id = p_review_id;
  insert into public.studyspace_game_content_audit(question_id, review_id, actor_id, action, details)
  values (p_question_id, p_review_id, auth.uid(), 'question_approved',
    jsonb_build_object('reviewer_id', (select reviewer_id from public.studyspace_game_content_reviews where id=p_review_id)));
  return true;
end;
$function$;
revoke all on function public.approve_studyspace_game_question(uuid,uuid) from public, anon;
grant execute on function public.approve_studyspace_game_question(uuid,uuid) to authenticated;

create or replace function public.verify_studyspace_educator_reviewer(
  p_reviewer_id uuid,
  p_verification_notes text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id=auth.uid() and p.role='admin' and p.account_status='active'
      and (auth.jwt() ->> 'aal')='aal2'
  ) then raise exception 'Active MFA-verified administrator access is required'; end if;
  if p_verification_notes is null or char_length(btrim(p_verification_notes)) < 10
     or char_length(p_verification_notes) > 2000 then
    raise exception 'Record the credential and affiliation checks before verification';
  end if;
  update public.studyspace_educator_reviewers
  set status='verified', verification_notes=btrim(p_verification_notes),
      verified_by=auth.uid(), verified_at=now(), updated_at=now()
  where id=p_reviewer_id and status='pending';
  if not found then raise exception 'Only a pending educator can be verified'; end if;
  insert into public.studyspace_game_content_audit(actor_id,action,details)
  values(auth.uid(),'reviewer_verified',jsonb_build_object('reviewer_id',p_reviewer_id,'evidence_recorded',true));
  return true;
end;
$function$;
revoke all on function public.verify_studyspace_educator_reviewer(uuid,text) from public,anon;
grant execute on function public.verify_studyspace_educator_reviewer(uuid,text) to authenticated;

create or replace function public.set_studyspace_game_question_review_outcome(
  p_question_id uuid,
  p_outcome text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare v_action text; v_review_id uuid;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id=auth.uid() and p.role='admin' and p.account_status='active'
      and (auth.jwt() ->> 'aal')='aal2'
  ) then raise exception 'Active MFA-verified administrator access is required'; end if;
  if p_outcome not in ('changes_requested','rejected') then raise exception 'Invalid review outcome'; end if;
  select cr.id into v_review_id
    from public.studyspace_game_content_reviews cr
    join public.studyspace_educator_reviewers r on r.id=cr.reviewer_id
    join public.studyspace_game_questions q on q.id=cr.question_id
    where cr.question_id=p_question_id
      and ((p_outcome='changes_requested' and cr.recommendation='revise')
        or (p_outcome='rejected' and cr.recommendation='reject'))
      and cr.review_status='submitted'
      and q.approval_status='in_review'
      and char_length(btrim(cr.review_evidence_reference)) >= 3
      and r.status='verified' and cr.reviewer_name_snapshot=r.full_name
      and cr.subject=q.subject and cr.minimum_age=q.min_age and cr.maximum_age=q.max_age
      and r.subjects @> array[q.subject]
      and q.min_age >= r.minimum_age and q.max_age <= r.maximum_age
    order by cr.reviewed_at desc limit 1;
  if v_review_id is null then raise exception 'A matching verified educator decision is required'; end if;
  update public.studyspace_game_questions
  set approval_status=p_outcome, is_active=false, needs_educator_review=true, updated_at=now(), updated_by=auth.uid()
  where id=p_question_id and approval_status='in_review';
  if not found then raise exception 'Question is not eligible for this review outcome'; end if;
  update public.studyspace_game_content_reviews set review_status='accepted' where id=v_review_id;
  if p_outcome='rejected' then delete from private.studyspace_game_answer_keys where question_id=p_question_id; end if;
  v_action := case when p_outcome='rejected' then 'question_rejected' else 'question_changes_requested' end;
  insert into public.studyspace_game_content_audit(question_id,review_id,actor_id,action,details)
  values(p_question_id,v_review_id,auth.uid(),v_action,jsonb_build_object('outcome',p_outcome));
  return true;
end;
$function$;
revoke all on function public.set_studyspace_game_question_review_outcome(uuid,text) from public,anon;
grant execute on function public.set_studyspace_game_question_review_outcome(uuid,text) to authenticated;

create or replace function public.retire_studyspace_game_question(p_question_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id=auth.uid() and p.role='admin' and p.account_status='active'
      and (auth.jwt() ->> 'aal')='aal2'
  ) then raise exception 'Active MFA-verified administrator access is required'; end if;
  update public.studyspace_game_questions
  set approval_status='retired', is_active=false, needs_educator_review=true, updated_at=now(), updated_by=auth.uid()
  where id=p_question_id and approval_status <> 'retired';
  if not found then raise exception 'Question is already retired or unavailable'; end if;
  delete from private.studyspace_game_answer_keys where question_id=p_question_id;
  insert into public.studyspace_game_content_audit(question_id,actor_id,action,details)
  values(p_question_id,auth.uid(),'question_retired','{}'::jsonb);
  return true;
end;
$function$;
revoke all on function public.retire_studyspace_game_question(uuid) from public,anon;
grant execute on function public.retire_studyspace_game_question(uuid) to authenticated;

create or replace function public.get_studyspace_game_catalog()
returns table (game_key text, title text, description text, game_mode text, content_language text)
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  if not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  return query
  select c.game_key, c.title, c.description, c.game_mode, c.content_language
  from public.studyspace_game_catalog c
  where c.is_active
    and (
      c.game_mode = 'local_only'
      or exists (
        select 1
        from public.studyspace_game_questions q
        join private.studyspace_game_answer_keys k on k.question_id = q.id
        where q.game_key = c.game_key
          and q.is_active
          and q.approval_status = 'approved'
          and not q.needs_educator_review
      )
    )
  order by case when c.game_mode = 'scored' then 0 else 1 end, c.title;
end;
$function$;

create or replace function public.start_studyspace_game(
  p_game_key text,
  p_client_request_id uuid
)
returns table (session_id uuid, game_key text, challenge jsonb, expires_at timestamptz)
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user uuid := (select auth.uid());
  v_session_id uuid;
  v_question_id uuid;
  v_challenge jsonb;
  v_expires_at timestamptz;
  v_existing_game_key text;
  v_max_points integer;
  v_learner_age integer := 9;
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  if p_game_key is null or p_client_request_id is null then
    raise exception 'A valid game and request identifier are required';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('game_start', 20, 60);

  select s.id, s.game_key, q.id, q.challenge, s.expires_at
    into v_session_id, v_existing_game_key, v_question_id, v_challenge, v_expires_at
  from public.studyspace_game_sessions s
  join public.studyspace_game_questions q on q.id = s.question_id
  where s.learner_id = v_user and s.client_request_id = p_client_request_id
    and q.is_active and q.approval_status = 'approved';

  if found then
    if v_existing_game_key <> p_game_key then
      raise exception 'The request identifier is already assigned to another game';
    end if;
    return query select v_session_id, v_existing_game_key, v_challenge, v_expires_at;
    return;
  end if;

  select coalesce(extract(year from age(timezone('Africa/Mbabane', now())::date, p.date_of_birth))::integer, 9)
    into v_learner_age
  from public.profiles p
  where p.id = v_user and p.role = 'learner' and p.account_status = 'active';

  if not exists (
    select 1 from public.studyspace_game_catalog c
    where c.game_key = p_game_key and c.is_active and c.game_mode = 'scored'
  ) then
    raise exception 'This scored game is not available';
  end if;

  select q.id, q.challenge, q.max_points into v_question_id, v_challenge, v_max_points
  from public.studyspace_game_questions q
  join private.studyspace_game_answer_keys k on k.question_id = q.id
  where q.game_key = p_game_key
    and q.is_active
    and q.content_language = 'English'
    and v_learner_age between q.min_age and q.max_age
    and not q.needs_educator_review
    and q.approval_status = 'approved'
  order by random()
  limit 1;

  if not found then
    raise exception 'No approved question is available for this game yet';
  end if;

  v_expires_at := clock_timestamp() + interval '7 days';
  insert into public.studyspace_game_sessions (
    learner_id, game_key, question_id, client_request_id, max_score, expires_at
  ) values (
    v_user, p_game_key, v_question_id, p_client_request_id, v_max_points, v_expires_at
  ) returning id into v_session_id;

  return query select v_session_id, p_game_key, v_challenge, v_expires_at;
end;
$function$;

create or replace function public.guess_studyspace_game_letter(
  p_session_id uuid,
  p_letter text
)
returns table (masked_word text, incorrect_guesses integer, remaining_attempts integer, is_solved boolean, is_failed boolean)
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user uuid := (select auth.uid());
  v_session public.studyspace_game_sessions%rowtype;
  v_answer_key jsonb;
  v_word text;
  v_guesses text[];
  v_wrong integer;
  v_pattern text;
  v_solved boolean;
  v_failed boolean;
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  if p_session_id is null or p_letter is null or p_letter !~ '^[a-zA-Z]$' then
    raise exception 'Choose one letter from A to Z';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('game_guess', 60, 60);

  select s.*
    into v_session
  from public.studyspace_game_sessions s
  where s.id = p_session_id and s.learner_id = v_user and s.game_key = 'the_rescue'
  for update;

  if not found or v_session.status <> 'started' or v_session.expires_at <= clock_timestamp() then
    raise exception 'This word challenge is no longer active';
  end if;

  select k.answer_key into v_answer_key
  from private.studyspace_game_answer_keys k
  join public.studyspace_game_questions q on q.id = k.question_id
  where k.question_id = v_session.question_id
    and q.is_active and q.approval_status = 'approved';

  v_word := lower(v_answer_key #>> '{}');
  if v_word is null or v_word !~ '^[a-z]+$' then
    raise exception 'This word challenge is not configured correctly';
  end if;

  v_guesses := v_session.letter_guesses;
  v_wrong := v_session.incorrect_guesses;
  if not (lower(p_letter) = any(v_guesses)) then
    v_guesses := array_append(v_guesses, lower(p_letter));
    if position(lower(p_letter) in v_word) = 0 then
      v_wrong := v_wrong + 1;
    end if;
  end if;

  select string_agg(
    case when substring(v_word from letters.position for 1) = any(v_guesses)
      then substring(v_word from letters.position for 1) else '_' end,
    ' ' order by letters.position
  )
  into v_pattern
  from generate_series(1, char_length(v_word)) as letters(position);

  v_solved := position('_' in v_pattern) = 0;
  v_failed := v_wrong >= 6 and not v_solved;

  update public.studyspace_game_sessions
  set letter_guesses = v_guesses,
      incorrect_guesses = v_wrong,
      status = case when v_failed then 'completed' else status end,
      score = case when v_failed then 0 else score end,
      submitted_at = case when v_failed then clock_timestamp() else submitted_at end,
      updated_at = clock_timestamp()
  where id = v_session.id;

  if v_failed then
    insert into public.audit_events (actor_id, event_type, target_type, target_id, details)
    values (v_user, 'learner_game_failed', 'studyspace_game_session', v_session.id::text,
      jsonb_build_object('game_key', 'the_rescue', 'incorrect_guesses', v_wrong));
  end if;

  return query select v_pattern, v_wrong, greatest(0, 6 - v_wrong), v_solved, v_failed;
end;
$function$;

revoke all on function public.guess_studyspace_game_letter(uuid,text) from public, anon;
grant execute on function public.guess_studyspace_game_letter(uuid,text) to authenticated;

create or replace function public.submit_studyspace_game(
  p_session_id uuid,
  p_answer jsonb,
  p_duration_seconds integer
)
returns table (session_id uuid, score integer, max_score integer, xp_awarded integer, total_xp bigint, level integer)
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user uuid := (select auth.uid());
  v_session public.studyspace_game_sessions%rowtype;
  v_answer_key jsonb;
  v_correct boolean := false;
  v_xp_today integer := 0;
  v_award integer := 0;
  v_total_xp bigint := 0;
  v_level integer := 1;
  v_local_date date := timezone('Africa/Mbabane', now())::date;
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  if p_session_id is null or p_answer is null
     or octet_length(p_answer::text) > 4096
     or p_duration_seconds is null or p_duration_seconds not between 1 and 3600 then
    raise exception 'The game answer or duration is invalid';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('game_submit', 20, 60);

  select s.*
    into v_session
  from public.studyspace_game_sessions s
  where s.id = p_session_id and s.learner_id = v_user
  for update;

  if not found then
    raise exception 'This game session is not available';
  end if;

  select k.answer_key into v_answer_key
  from private.studyspace_game_answer_keys k
  join public.studyspace_game_questions q on q.id = k.question_id
  where k.question_id = v_session.question_id
    and q.is_active and q.approval_status = 'approved';

  if v_session.status = 'completed' then
    select greatest(0, coalesce(sum(e.points), 0))::bigint into v_total_xp
    from public.student_xp_events e where e.learner_id = v_user;
    v_level := floor(sqrt(v_total_xp::numeric / 100))::integer + 1;
    return query select v_session.id, v_session.score, v_session.max_score,
      v_session.xp_awarded, v_total_xp, v_level;
    return;
  end if;

  if v_session.status <> 'started' or v_session.expires_at <= clock_timestamp() then
    raise exception 'This game session has expired. Start a new round';
  end if;
  if v_answer_key is null then
    raise exception 'This question is no longer approved for scoring';
  end if;

  if v_session.game_key = 'the_rescue' and exists (
    select 1
    from regexp_split_to_table(lower(v_answer_key #>> '{}'), '') as letters(letter)
    where letters.letter <> ''
      and not (letters.letter = any(v_session.letter_guesses))
  ) then
    raise exception 'Finish the letter challenge before submitting';
  end if;

  v_correct := case
    when jsonb_typeof(v_answer_key) = 'array' then v_answer_key @> jsonb_build_array(p_answer)
    when jsonb_typeof(v_answer_key) = 'string' and jsonb_typeof(p_answer) = 'string'
      then lower(btrim(v_answer_key #>> '{}')) = lower(btrim(p_answer #>> '{}'))
    else v_answer_key = p_answer
  end;

  update public.studyspace_game_sessions
  set status = 'completed',
      score = case when v_correct then v_session.max_score else 0 end,
      duration_seconds = p_duration_seconds,
      submitted_at = clock_timestamp(),
      updated_at = clock_timestamp()
  where id = v_session.id;

  if v_correct then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(v_user::text || ':game-xp:' || v_local_date::text, 0)
    );
    select coalesce(sum(e.points), 0)::integer into v_xp_today
    from public.student_xp_events e
    where e.learner_id = v_user
      and e.event_type = 'game_completed'
      and e.metadata ->> 'activity_date' = v_local_date::text;

    if v_xp_today < 100 then
      v_award := least(10, 100 - v_xp_today);
      insert into public.student_xp_events (
        learner_id, event_key, event_type, points, metadata
      ) values (
        v_user,
        'game-session:' || v_session.id::text,
        'game_completed',
        v_award,
        jsonb_build_object(
          'game_key', v_session.game_key,
          'session_id', v_session.id,
          'score', v_session.max_score,
          'activity_date', v_local_date
        )
      )
      on conflict (learner_id, event_key) do nothing;
    end if;
  end if;

  perform private.record_studyspace_daily_activity(v_user, v_local_date, 0, 0, 0, 0);
  perform private.evaluate_studyspace_badges(v_user);

  update public.studyspace_game_sessions
  set xp_awarded = v_award, updated_at = clock_timestamp()
  where id = v_session.id;

  insert into public.audit_events (actor_id, event_type, target_type, target_id, details)
  values (v_user, 'learner_game_completed', 'studyspace_game_session', v_session.id::text,
    jsonb_build_object('game_key', v_session.game_key, 'score', case when v_correct then v_session.max_score else 0 end, 'xp_awarded', v_award));

  select greatest(0, coalesce(sum(e.points), 0))::bigint into v_total_xp
  from public.student_xp_events e where e.learner_id = v_user;
  v_level := floor(sqrt(v_total_xp::numeric / 100))::integer + 1;

  return query select v_session.id,
    case when v_correct then v_session.max_score else 0 end,
    v_session.max_score, v_award, v_total_xp, v_level;
end;
$function$;

revoke all on function public.submit_studyspace_game(uuid,jsonb,integer) from public, anon;
grant execute on function public.submit_studyspace_game(uuid,jsonb,integer) to authenticated;

commit;
