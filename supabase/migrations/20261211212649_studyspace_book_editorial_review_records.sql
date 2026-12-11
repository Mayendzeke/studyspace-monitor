-- Book-level educator review records for the original reading library.
-- Review submissions are evidence records only; they never change publication status.

begin;

create table if not exists public.studyspace_book_editorial_reviews (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.studyspace_books(id) on delete cascade,
  reviewer_id uuid not null references public.studyspace_educator_reviewers(id) on delete restrict,
  reviewer_name_snapshot text not null check (char_length(btrim(reviewer_name_snapshot)) between 2 and 120),
  review_scope text not null check (review_scope in ('manuscript','assessment')),
  recommendation text not null check (recommendation in ('approve','revise','reject')),
  criteria jsonb not null check (jsonb_typeof(criteria) = 'object' and pg_column_size(criteria) <= 12000),
  reviewer_notes text not null check (char_length(btrim(reviewer_notes)) between 10 and 5000),
  evidence_reference text not null check (char_length(btrim(evidence_reference)) between 8 and 2000),
  reviewed_at timestamptz not null default now(),
  recorded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists studyspace_book_editorial_reviews_book_idx
  on public.studyspace_book_editorial_reviews(book_id, review_scope, reviewed_at desc);
create index if not exists studyspace_book_editorial_reviews_reviewer_idx
  on public.studyspace_book_editorial_reviews(reviewer_id, reviewed_at desc);

alter table public.studyspace_book_editorial_reviews enable row level security;
revoke all on public.studyspace_book_editorial_reviews from public, anon, authenticated, service_role;
grant select on public.studyspace_book_editorial_reviews to authenticated;

drop policy if exists "studyspace book editorial reviews founder mfa read" on public.studyspace_book_editorial_reviews;
create policy "studyspace book editorial reviews founder mfa read"
  on public.studyspace_book_editorial_reviews for select to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin' and p.account_status = 'active'
      and (auth.jwt() ->> 'aal') = 'aal2'
  ));

create or replace function public.record_studyspace_book_editorial_review(
  p_book_id uuid,
  p_reviewer_id uuid,
  p_review_scope text,
  p_recommendation text,
  p_criteria jsonb,
  p_reviewer_notes text,
  p_evidence_reference text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_book record;
  v_reviewer record;
  v_required text[];
  v_key text;
  v_value text;
  v_review_id uuid;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
      and p.account_status = 'active' and (auth.jwt() ->> 'aal') = 'aal2'
  ) then
    raise exception 'Active MFA-verified Founder access is required';
  end if;

  if p_review_scope not in ('manuscript','assessment')
     or p_recommendation not in ('approve','revise','reject') then
    raise exception 'Choose a valid review scope and recommendation';
  end if;

  if p_reviewer_notes is null or char_length(btrim(p_reviewer_notes)) < 10
     or char_length(p_reviewer_notes) > 5000 then
    raise exception 'Reviewer notes must contain at least 10 characters';
  end if;
  if p_evidence_reference is null or char_length(btrim(p_evidence_reference)) < 8
     or char_length(p_evidence_reference) > 2000 then
    raise exception 'A signed review or correspondence evidence reference is required';
  end if;
  if p_criteria is null or jsonb_typeof(p_criteria) <> 'object' then
    raise exception 'Complete all review criteria before recording the decision';
  end if;

  if p_review_scope = 'manuscript' then
    v_required := array['factual_accuracy','coherence','reading_level','cultural_suitability','language_quality','safety_privacy','manuscript_completeness'];
  else
    v_required := array['answer_accuracy','clarity','manuscript_alignment','distractor_quality','accepted_answers','difficulty_fit','explanations'];
  end if;

  if (select count(*) from jsonb_object_keys(p_criteria)) <> cardinality(v_required) then
    raise exception 'The review must contain exactly the seven required criteria for this review scope';
  end if;
  foreach v_key in array v_required loop
    if not (p_criteria ? v_key) then
      raise exception 'Missing required review criterion: %', v_key;
    end if;
    v_value := p_criteria ->> v_key;
    if v_value is null or char_length(btrim(v_value)) < 3 or char_length(v_value) > 2000 then
      raise exception 'Each review criterion needs a meaningful note of at least three characters';
    end if;
  end loop;

  select id,title,slug,age_min,age_max,language,status
  into v_book
  from public.studyspace_books
  where id = p_book_id;
  if not found then raise exception 'Book not found'; end if;
  if v_book.status <> 'in_review' then
    raise exception 'Book-level editorial review can only be recorded while the book is in review';
  end if;

  select id,full_name,status,subjects,minimum_age,maximum_age
  into v_reviewer
  from public.studyspace_educator_reviewers
  where id = p_reviewer_id;
  if not found or v_reviewer.status <> 'verified' then
    raise exception 'Only a verified educator can be recorded as a book reviewer';
  end if;
  if v_reviewer.minimum_age > v_book.age_min or v_reviewer.maximum_age < v_book.age_max then
    raise exception 'The verified educator age range must cover the book audience';
  end if;
  if not (v_reviewer.subjects && array['English','Literature','Reading','Literacy','Language Arts','Educational Assessment','Assessment']) then
    raise exception 'The educator must have a verified English, literature, reading, literacy or assessment subject';
  end if;

  insert into public.studyspace_book_editorial_reviews(
    book_id,reviewer_id,reviewer_name_snapshot,review_scope,recommendation,
    criteria,reviewer_notes,evidence_reference,recorded_by
  ) values (
    p_book_id,p_reviewer_id,v_reviewer.full_name,p_review_scope,p_recommendation,
    p_criteria,btrim(p_reviewer_notes),btrim(p_evidence_reference),auth.uid()
  ) returning id into v_review_id;

  return v_review_id;
end;
$function$;

revoke all on function public.record_studyspace_book_editorial_review(uuid,uuid,text,text,jsonb,text,text) from public, anon;
grant execute on function public.record_studyspace_book_editorial_review(uuid,uuid,text,text,jsonb,text,text) to authenticated;

commit;
