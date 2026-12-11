-- Study Space national institution directory and controlled examination library.
create table if not exists public.studyspace_institutions (
  id uuid primary key default gen_random_uuid(),
  country text not null default 'Eswatini',
  name text not null,
  normalized_name text generated always as (lower(regexp_replace(trim(name), '\s+', ' ', 'g'))) stored,
  institution_type text not null check (institution_type in ('primary_school','secondary_school','combined_school','university','college','tvet','adult_learning','other')),
  region text,
  town text,
  authority_name text,
  registration_status text,
  source_url text,
  source_title text,
  source_version text,
  source_checked_at timestamptz,
  verification_status text not null default 'pending_verification' check (verification_status in ('pending_verification','verified','needs_review','inactive')),
  notes text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(country, normalized_name)
);
create index if not exists studyspace_institutions_lookup_idx on public.studyspace_institutions(country,institution_type,verification_status,normalized_name);

create table if not exists public.studyspace_curriculum_offerings (
  id uuid primary key default gen_random_uuid(),
  country text not null default 'Eswatini',
  institution_id uuid references public.studyspace_institutions(id) on delete set null,
  authority_name text not null,
  curriculum_name text not null,
  qualification_level text not null,
  grade_or_form text,
  subject_name text not null,
  course_name text,
  module_code text,
  module_name text,
  language text,
  syllabus_title text,
  syllabus_version text,
  academic_year text,
  source_url text not null,
  source_type text not null check (source_type in ('ministry_framework','official_syllabus','exam_board','institution_catalogue','institution_handbook','other')),
  verification_status text not null default 'pending_verification' check (verification_status in ('pending_verification','verified','needs_review','retired')),
  verified_by uuid references public.profiles(id),
  verified_at timestamptz,
  last_checked_at timestamptz,
  learning_objectives jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists studyspace_curriculum_lookup_idx on public.studyspace_curriculum_offerings(country,qualification_level,grade_or_form,subject_name,verification_status);

create table if not exists public.studyspace_exam_papers (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  paper_kind text not null check (paper_kind in ('past_examination','administrator_prepared','studyspace_generated')),
  examination_board text,
  institution_id uuid references public.studyspace_institutions(id) on delete set null,
  institution_name text,
  country text not null default 'Eswatini',
  curriculum_name text,
  qualification_level text not null,
  grade_or_form text,
  course_name text,
  module_code text,
  module_name text,
  subject_name text not null,
  topic text,
  paper_number text,
  examination_session text,
  examination_year integer check (examination_year is null or examination_year between 1900 and 2100),
  language text not null default 'English',
  duration_minutes integer check (duration_minutes is null or duration_minutes between 1 and 1440),
  total_marks numeric check (total_marks is null or total_marks >= 0),
  paper_storage_path text not null,
  marking_scheme_storage_path text,
  source_title text,
  source_url text,
  source_reference text,
  copyright_status text not null default 'permission_pending' check (copyright_status in ('owned_by_studyspace','public_domain_verified','licensed_for_distribution','permission_pending','link_only','restricted')),
  permission_notes text,
  verification_status text not null default 'draft' check (verification_status in ('draft','pending_review','approved','rejected','archived')),
  visibility text not null default 'private' check (visibility in ('private','assigned_learners','all_learners')),
  created_by uuid not null references public.profiles(id),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists studyspace_exam_papers_search_idx on public.studyspace_exam_papers(country,qualification_level,grade_or_form,subject_name,examination_year,verification_status);
create index if not exists studyspace_exam_papers_visibility_idx on public.studyspace_exam_papers(verification_status,visibility,paper_kind);

alter table public.studyspace_institutions enable row level security;
alter table public.studyspace_curriculum_offerings enable row level security;
alter table public.studyspace_exam_papers enable row level security;

drop policy if exists "Verified institution directory is readable" on public.studyspace_institutions;
create policy "Verified institution directory is readable" on public.studyspace_institutions for select to authenticated using (verification_status='verified' or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
drop policy if exists "Admins manage institution directory" on public.studyspace_institutions;
create policy "Admins manage institution directory" on public.studyspace_institutions for all to authenticated using (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin')) with check (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));

drop policy if exists "Verified curriculum is readable" on public.studyspace_curriculum_offerings;
create policy "Verified curriculum is readable" on public.studyspace_curriculum_offerings for select to authenticated using (verification_status='verified' or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
drop policy if exists "Admins manage curriculum catalogue" on public.studyspace_curriculum_offerings;
create policy "Admins manage curriculum catalogue" on public.studyspace_curriculum_offerings for all to authenticated using (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin')) with check (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));

drop policy if exists "Learners read approved papers" on public.studyspace_exam_papers;
create policy "Learners read approved papers" on public.studyspace_exam_papers for select to authenticated using (verification_status='approved' and (visibility='all_learners' or (visibility='assigned_learners' and exists(select 1 from public.resource_assignments ra where ra.resource_id=studyspace_exam_papers.id and ra.learner_id=auth.uid()))));
drop policy if exists "Admins manage examination library" on public.studyspace_exam_papers;
create policy "Admins manage examination library" on public.studyspace_exam_papers for all to authenticated using (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin')) with check (exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('studyspace-exam-papers','studyspace-exam-papers',false,52428800,array['application/pdf','image/jpeg','image/png'])
on conflict (id) do update set public=false,file_size_limit=52428800,allowed_mime_types=array['application/pdf','image/jpeg','image/png'];

drop policy if exists "Admins upload exam papers" on storage.objects;
create policy "Admins upload exam papers" on storage.objects for insert to authenticated with check (bucket_id='studyspace-exam-papers' and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
drop policy if exists "Admins update exam papers" on storage.objects;
create policy "Admins update exam papers" on storage.objects for update to authenticated using (bucket_id='studyspace-exam-papers' and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin')) with check (bucket_id='studyspace-exam-papers' and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
drop policy if exists "Admins delete exam papers" on storage.objects;
create policy "Admins delete exam papers" on storage.objects for delete to authenticated using (bucket_id='studyspace-exam-papers' and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
drop policy if exists "Learners read approved exam paper files" on storage.objects;
create policy "Learners read approved exam paper files" on storage.objects for select to authenticated using (
 bucket_id='studyspace-exam-papers' and exists(
   select 1 from public.studyspace_exam_papers ep
   where ep.paper_storage_path=name and ep.verification_status='approved'
   and (ep.visibility='all_learners' or (ep.visibility='assigned_learners' and exists(select 1 from public.resource_assignments ra where ra.resource_id=ep.id and ra.learner_id=auth.uid())))
 )
);

