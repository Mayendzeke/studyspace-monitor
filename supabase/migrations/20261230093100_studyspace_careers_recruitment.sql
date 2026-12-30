create table if not exists public.monitor_recruitment_applications (
  id uuid primary key default gen_random_uuid(),
  application_ref text not null unique default ('SS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  applicant_full_name text not null check (char_length(trim(applicant_full_name)) between 2 and 120),
  applicant_preferred_name text,
  applicant_email text not null check (char_length(applicant_email) <= 254),
  applicant_phone text not null check (char_length(applicant_phone) between 5 and 40),
  applicant_location text,
  applicant_country text not null default 'Eswatini',
  position_key text not null check (position_key = any (array[
    'coo','cto','security_officer','devops','support','finance','hr',
    'data_analytics','ai_engineer','school_success','content_team',
    'marketing','sales','compliance'
  ])),
  position_title text not null,
  highest_qualification text not null,
  education_summary text not null,
  experience_summary text not null,
  motivation text not null,
  references_text text,
  employment_preference text,
  cv_path text not null,
  cv_file_name text not null,
  qualifications_path text,
  qualifications_file_name text,
  privacy_notice_accepted_at timestamptz not null,
  source text not null default 'public_careers_portal',
  status text not null default 'submitted' check (status = any (array[
    'submitted','reviewing','shortlisted','interview','approved','invited','rejected','withdrawn'
  ])),
  review_notes text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  hired_profile_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists monitor_recruitment_created_idx
  on public.monitor_recruitment_applications (created_at desc);
create index if not exists monitor_recruitment_status_idx
  on public.monitor_recruitment_applications (status, created_at desc);
create index if not exists monitor_recruitment_email_idx
  on public.monitor_recruitment_applications (lower(applicant_email));

alter table public.monitor_recruitment_applications enable row level security;
revoke all on public.monitor_recruitment_applications from public, anon, authenticated;
grant select, update on public.monitor_recruitment_applications to authenticated;

drop policy if exists monitor_recruitment_hr_read on public.monitor_recruitment_applications;
create policy monitor_recruitment_hr_read on public.monitor_recruitment_applications
  for select to authenticated
  using (public.main_has_permission('hr.view'));

drop policy if exists monitor_recruitment_hr_update on public.monitor_recruitment_applications;
create policy monitor_recruitment_hr_update on public.monitor_recruitment_applications
  for update to authenticated
  using (public.main_has_permission('hr.manage'))
  with check (public.main_has_permission('hr.manage'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('studyspace-recruitment','studyspace-recruitment',false,5242880,array[
  'application/pdf','application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/plain'
])
on conflict (id) do update
set public=false,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists studyspace_recruitment_hr_read on storage.objects;
create policy studyspace_recruitment_hr_read on storage.objects
  for select to authenticated
  using (bucket_id='studyspace-recruitment' and public.main_has_permission('hr.view'));

comment on table public.monitor_recruitment_applications is
  'Private Study Space Careers applications. Public submissions are accepted only through the apply-studyspace-careers Edge Function; HR/Founder access is permission-gated.';
