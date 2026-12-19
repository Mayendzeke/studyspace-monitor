create table if not exists public.student_academic_progression_history (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles(id) on delete cascade,
  transition_key text not null check (char_length(transition_key) between 1 and 240),
  transition_type text not null check (transition_type in ('school_year','semester')),
  previous_academic_year text,
  next_academic_year text,
  previous_level text,
  next_level text,
  previous_grade text,
  next_grade text,
  institution text,
  course text,
  subject_snapshot jsonb not null default '[]'::jsonb check (jsonb_typeof(subject_snapshot) = 'array'),
  profile_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(profile_snapshot) = 'object'),
  decided_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint student_academic_progression_history_learner_transition_unique unique (learner_id, transition_key)
);

create index if not exists student_academic_progression_history_learner_created_idx
  on public.student_academic_progression_history (learner_id, created_at desc);

alter table public.student_academic_progression_history enable row level security;

drop policy if exists "Learners read their own academic progression history"
  on public.student_academic_progression_history;
create policy "Learners read their own academic progression history"
  on public.student_academic_progression_history
  for select
  to authenticated
  using (learner_id = (select auth.uid()));

revoke all on table public.student_academic_progression_history from anon, authenticated;
grant select on table public.student_academic_progression_history to authenticated;

create or replace function public.complete_student_academic_transition(
  p_transition_key text,
  p_transition_type text,
  p_previous_academic_year text default null,
  p_next_academic_year text default null,
  p_previous_level text default null,
  p_next_level text default null,
  p_previous_grade text default null,
  p_next_grade text default null,
  p_institution text default null,
  p_course text default null,
  p_subject_snapshot jsonb default '[]'::jsonb,
  p_profile_snapshot jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_learner_id uuid := auth.uid();
  v_history_id uuid;
begin
  if v_learner_id is null then
    raise exception 'An authenticated learner session is required.' using errcode = '42501';
  end if;

  if p_transition_type is null or p_transition_type not in ('school_year', 'semester') then
    raise exception 'Unsupported academic transition type.' using errcode = '22023';
  end if;

  if p_transition_key is null or char_length(p_transition_key) not between 1 and 240 then
    raise exception 'A valid academic transition key is required.' using errcode = '22023';
  end if;

  if p_subject_snapshot is null or jsonb_typeof(p_subject_snapshot) <> 'array'
     or p_profile_snapshot is null or jsonb_typeof(p_profile_snapshot) <> 'object' then
    raise exception 'Academic history snapshots have an invalid format.' using errcode = '22023';
  end if;

  perform 1
    from public.profiles
   where id = v_learner_id
     and role = 'learner'
     and account_status = 'active'
   for update;

  if not found or not public.is_active_studyspace_learner() then
    raise exception 'The learner account must be active and eligible to complete an academic transition.' using errcode = '42501';
  end if;

  select id into v_history_id
    from public.student_academic_progression_history
   where learner_id = v_learner_id
     and transition_key = p_transition_key;

  if v_history_id is not null then
    return v_history_id;
  end if;

  if p_transition_type = 'school_year' then
    if coalesce(p_next_academic_year, '') = ''
       or coalesce(p_next_level, '') = ''
       or coalesce(p_next_grade, '') = '' then
      raise exception 'The next academic year, education stage and grade are required.' using errcode = '22023';
    end if;

    update public.profiles
       set grade = p_next_grade,
           academic_year = p_next_academic_year,
           education_level = p_next_level,
           updated_at = now()
     where id = v_learner_id
       and role = 'learner'
       and account_status = 'active';

    if not found then
      raise exception 'The learner profile could not be advanced.' using errcode = '42501';
    end if;
  end if;

  insert into public.student_academic_progression_history (
    learner_id, transition_key, transition_type,
    previous_academic_year, next_academic_year,
    previous_level, next_level, previous_grade, next_grade,
    institution, course, subject_snapshot, profile_snapshot
  ) values (
    v_learner_id, p_transition_key, p_transition_type,
    p_previous_academic_year, p_next_academic_year,
    p_previous_level, p_next_level, p_previous_grade, p_next_grade,
    p_institution, p_course, p_subject_snapshot, p_profile_snapshot
  )
  on conflict (learner_id, transition_key) do nothing
  returning id into v_history_id;

  if v_history_id is null then
    select id into v_history_id
      from public.student_academic_progression_history
     where learner_id = v_learner_id
       and transition_key = p_transition_key;
  end if;

  return v_history_id;
end;
$function$;

revoke all on function public.complete_student_academic_transition(
  text, text, text, text, text, text, text, text, text, text, jsonb, jsonb
) from public, anon;
grant execute on function public.complete_student_academic_transition(
  text, text, text, text, text, text, text, text, text, text, jsonb, jsonb
) to authenticated;

comment on table public.student_academic_progression_history is
  'Immutable learner-owned snapshots of annual school and tertiary semester transitions. Previous subjects and profile data are preserved before a change.';
comment on function public.complete_student_academic_transition(
  text, text, text, text, text, text, text, text, text, text, jsonb, jsonb
) is
  'Completes an idempotent learner academic transition, preserves the prior snapshot, and advances school-year grade fields only for an active authenticated learner.';
