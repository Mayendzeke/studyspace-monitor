-- Live Study Space security, client telemetry, AI usage, BI, Finance and HR data surfaces.

-- Mirror existing platform audit events into the SOC without copying learner identifiers or raw details.
create unique index if not exists monitor_soc_audit_external_ref_idx
  on public.monitor_operations_records(external_ref)
  where module='security' and source='studyspace-audit' and external_ref is not null;

create or replace function public.monitor_bridge_audit_event()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  severity_value text;
  status_value text;
begin
  severity_value := case
    when lower(new.event_type) ~ '(unauthori[sz]ed|denied|failed|suspicious|blocked|invalid)' then 'high'
    when lower(new.event_type) ~ '(revoked|disabled|deactivated|deleted|reset)' then 'medium'
    else 'info'
  end;
  status_value := case when severity_value in ('high','medium') then 'open' else 'closed' end;

  insert into public.monitor_operations_records(
    module,record_type,title,description,status,severity,source,external_ref,occurred_at,created_by,updated_by
  ) values (
    'security','security_event',left(new.event_type,180),
    'Automatically ingested from the Study Space audit event stream. Sensitive target identifiers and event details are intentionally excluded.',
    status_value,severity_value,'studyspace-audit',new.id::text,coalesce(new.created_at,now()),auth.uid(),auth.uid()
  )
  on conflict do nothing;
  return new;
end;
$$;
revoke all on function public.monitor_bridge_audit_event() from public,anon,authenticated;
drop trigger if exists monitor_bridge_audit_events_to_soc on public.audit_events;
create trigger monitor_bridge_audit_events_to_soc
after insert on public.audit_events
for each row execute function public.monitor_bridge_audit_event();

insert into public.monitor_operations_records(
  module,record_type,title,description,status,severity,source,external_ref,occurred_at
)
select
  'security','security_event',left(event_type,180),
  'Historical event ingested from the Study Space audit event stream. Sensitive target identifiers and event details are intentionally excluded.',
  case when lower(event_type) ~ '(unauthori[sz]ed|denied|failed|suspicious|blocked|invalid|revoked|disabled|deactivated|deleted|reset)' then 'open' else 'closed' end,
  case
    when lower(event_type) ~ '(unauthori[sz]ed|denied|failed|suspicious|blocked|invalid)' then 'high'
    when lower(event_type) ~ '(revoked|disabled|deactivated|deleted|reset)' then 'medium'
    else 'info'
  end,
  'studyspace-audit',id::text,coalesce(created_at,now())
from public.audit_events
on conflict do nothing;

-- Client telemetry is ingested through a rate-limited RPC; clients cannot write arbitrary rows.
create table if not exists public.monitor_client_telemetry (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('navigation','client_error','unhandled_rejection','page_load')),
  route text not null default '' check (char_length(route) <= 80),
  duration_ms integer check (duration_ms is null or duration_ms between 0 and 120000),
  detail text check (detail is null or char_length(detail) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists monitor_client_telemetry_created_idx on public.monitor_client_telemetry(created_at desc);
create index if not exists monitor_client_telemetry_actor_idx on public.monitor_client_telemetry(actor_id,created_at desc);
alter table public.monitor_client_telemetry enable row level security;
drop policy if exists monitor_client_telemetry_read on public.monitor_client_telemetry;
create policy monitor_client_telemetry_read on public.monitor_client_telemetry
for select to authenticated using (public.main_has_permission('telemetry.view'));
grant select on public.monitor_client_telemetry to authenticated;
revoke all on public.monitor_client_telemetry from anon;
revoke insert,update,delete on public.monitor_client_telemetry from anon,authenticated;

create or replace function public.monitor_capture_client_telemetry(
  p_event_type text,
  p_route text,
  p_duration_ms integer default null,
  p_detail text default null
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare recent_count integer;
begin
  if auth.uid() is null or not public.main_has_permission('monitor.access') then
    raise exception 'Monitor access is required' using errcode='42501';
  end if;
  if p_event_type not in ('navigation','client_error','unhandled_rejection','page_load') then
    raise exception 'Unsupported telemetry event' using errcode='22023';
  end if;
  if char_length(coalesce(p_route,'')) > 80 or (p_duration_ms is not null and p_duration_ms not between 0 and 120000) or char_length(coalesce(p_detail,'')) > 300 then
    raise exception 'Telemetry fields exceed the allowed limits' using errcode='22023';
  end if;
  select count(*) into recent_count from public.monitor_client_telemetry
  where actor_id=auth.uid() and created_at > now()-interval '1 minute';
  if recent_count >= 60 then
    raise exception 'Telemetry rate limit exceeded' using errcode='42900';
  end if;
  insert into public.monitor_client_telemetry(actor_id,event_type,route,duration_ms,detail)
  values(auth.uid(),p_event_type,coalesce(p_route,''),p_duration_ms,nullif(regexp_replace(coalesce(p_detail,''),'\s+',' ','g'),''));
end;
$$;
revoke all on function public.monitor_capture_client_telemetry(text,text,integer,text) from public,anon;
grant execute on function public.monitor_capture_client_telemetry(text,text,integer,text) to authenticated;

-- Aggregated AI health data never returns actor identities or prompts.
create or replace function public.monitor_ai_health_summary(p_days integer default 7)
returns table(provider text,purpose text,request_count bigint,input_characters bigint,output_characters bigint,last_used_at timestamptz)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if not public.main_has_permission('ai.view') then
    raise exception 'AI health permission is required' using errcode='42501';
  end if;
  return query
  select u.provider,u.purpose,count(*)::bigint,sum(u.input_characters)::bigint,sum(u.output_characters)::bigint,max(u.created_at)
  from public.ai_generation_usage u
  where u.created_at >= now()-make_interval(days => greatest(1,least(coalesce(p_days,7),90)))
  group by u.provider,u.purpose
  order by max(u.created_at) desc;
end;
$$;
revoke all on function public.monitor_ai_health_summary(integer) from public,anon;
grant execute on function public.monitor_ai_health_summary(integer) to authenticated;

-- Finance ledger is separated from generic operational notes and is finance-role scoped.
create table if not exists public.monitor_finance_entries (
  id uuid primary key default gen_random_uuid(),
  entry_date date not null default current_date,
  entry_type text not null check (entry_type in ('income','expense','refund','payroll','other')),
  category text not null check (char_length(category) between 1 and 100),
  description text not null default '' check (char_length(description) <= 1200),
  amount numeric(14,2) not null check (amount >= 0),
  currency text not null default 'SZL' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'draft' check (status in ('draft','posted','void')),
  reference text check (reference is null or char_length(reference) <= 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid()
);
create index if not exists monitor_finance_entries_date_idx on public.monitor_finance_entries(entry_date desc);
create index if not exists monitor_finance_entries_status_idx on public.monitor_finance_entries(status,entry_type);
alter table public.monitor_finance_entries enable row level security;
drop policy if exists monitor_finance_entries_read on public.monitor_finance_entries;
create policy monitor_finance_entries_read on public.monitor_finance_entries
for select to authenticated using (public.main_has_permission('finance.view'));
drop policy if exists monitor_finance_entries_insert on public.monitor_finance_entries;
create policy monitor_finance_entries_insert on public.monitor_finance_entries
for insert to authenticated with check (public.main_has_permission('finance.manage') and created_by=(select auth.uid()) and updated_by=(select auth.uid()));
drop policy if exists monitor_finance_entries_update on public.monitor_finance_entries;
create policy monitor_finance_entries_update on public.monitor_finance_entries
for update to authenticated using (public.main_has_permission('finance.manage'))
with check (public.main_has_permission('finance.manage') and updated_by=(select auth.uid()));
drop policy if exists monitor_finance_entries_delete on public.monitor_finance_entries;
create policy monitor_finance_entries_delete on public.monitor_finance_entries
for delete to authenticated using (public.main_has_permission('finance.manage'));
grant select,insert,update,delete on public.monitor_finance_entries to authenticated;
revoke all on public.monitor_finance_entries from anon;

create table if not exists public.monitor_finance_audit (
  id bigint generated always as identity primary key,
  entry_id uuid,
  action text not null,
  actor_id uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now(),
  summary jsonb not null default '{}'::jsonb
);
alter table public.monitor_finance_audit enable row level security;
drop policy if exists monitor_finance_audit_read on public.monitor_finance_audit;
create policy monitor_finance_audit_read on public.monitor_finance_audit
for select to authenticated using (public.main_has_permission('finance.view'));
grant select on public.monitor_finance_audit to authenticated;
revoke all on public.monitor_finance_audit from anon;

create or replace function public.monitor_finance_audit_write()
returns trigger language plpgsql security definer set search_path=public,auth as $$
begin
  if tg_op='DELETE' then
    insert into public.monitor_finance_audit(entry_id,action,actor_id,summary)
    values(old.id,tg_op,auth.uid(),jsonb_build_object('entry_type',old.entry_type,'amount',old.amount,'currency',old.currency,'status',old.status));
    return old;
  elsif tg_op='UPDATE' then
    new.updated_at=now();
    insert into public.monitor_finance_audit(entry_id,action,actor_id,summary)
    values(new.id,tg_op,auth.uid(),jsonb_build_object('entry_type',new.entry_type,'amount',new.amount,'currency',new.currency,'status',new.status));
    return new;
  else
    insert into public.monitor_finance_audit(entry_id,action,actor_id,summary)
    values(new.id,tg_op,auth.uid(),jsonb_build_object('entry_type',new.entry_type,'amount',new.amount,'currency',new.currency,'status',new.status));
    return new;
  end if;
end;
$$;
revoke all on function public.monitor_finance_audit_write() from public,anon,authenticated;
drop trigger if exists monitor_finance_entries_audit on public.monitor_finance_entries;
create trigger monitor_finance_entries_audit before insert or update or delete on public.monitor_finance_entries
for each row execute function public.monitor_finance_audit_write();

-- HR records are attached only to staff profiles and are isolated from Finance and learner data.
create table if not exists public.monitor_hr_staff_records (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  job_title text not null default '' check (char_length(job_title) <= 120),
  department text not null default '' check (char_length(department) <= 100),
  employment_type text not null default 'full_time' check (employment_type in ('full_time','part_time','contract','temporary','intern')),
  employment_status text not null default 'active' check (employment_status in ('active','on_leave','suspended','ended')),
  start_date date,
  notes text not null default '' check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid()
);
create index if not exists monitor_hr_staff_department_idx on public.monitor_hr_staff_records(department,employment_status);
alter table public.monitor_hr_staff_records enable row level security;
drop policy if exists monitor_hr_staff_records_read on public.monitor_hr_staff_records;
create policy monitor_hr_staff_records_read on public.monitor_hr_staff_records
for select to authenticated using (public.main_has_permission('hr.view'));
drop policy if exists monitor_hr_staff_records_insert on public.monitor_hr_staff_records;
create policy monitor_hr_staff_records_insert on public.monitor_hr_staff_records
for insert to authenticated with check (
  public.main_has_permission('hr.manage') and created_by=(select auth.uid()) and updated_by=(select auth.uid())
  and exists(select 1 from public.profiles p where p.id=profile_id and p.role='staff')
);
drop policy if exists monitor_hr_staff_records_update on public.monitor_hr_staff_records;
create policy monitor_hr_staff_records_update on public.monitor_hr_staff_records
for update to authenticated using (public.main_has_permission('hr.manage'))
with check (
  public.main_has_permission('hr.manage') and updated_by=(select auth.uid())
  and exists(select 1 from public.profiles p where p.id=profile_id and p.role='staff')
);
drop policy if exists monitor_hr_staff_records_delete on public.monitor_hr_staff_records;
create policy monitor_hr_staff_records_delete on public.monitor_hr_staff_records
for delete to authenticated using (public.main_has_permission('hr.manage'));
grant select,insert,update,delete on public.monitor_hr_staff_records to authenticated;
revoke all on public.monitor_hr_staff_records from anon;

create table if not exists public.monitor_hr_audit (
  id bigint generated always as identity primary key,
  record_id uuid,
  action text not null,
  actor_id uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now(),
  summary jsonb not null default '{}'::jsonb
);
alter table public.monitor_hr_audit enable row level security;
drop policy if exists monitor_hr_audit_read on public.monitor_hr_audit;
create policy monitor_hr_audit_read on public.monitor_hr_audit
for select to authenticated using (public.main_has_permission('hr.view'));
grant select on public.monitor_hr_audit to authenticated;
revoke all on public.monitor_hr_audit from anon;

create or replace function public.monitor_hr_audit_write()
returns trigger language plpgsql security definer set search_path=public,auth as $$
begin
  if tg_op='DELETE' then
    insert into public.monitor_hr_audit(record_id,action,actor_id,summary)
    values(old.id,tg_op,auth.uid(),jsonb_build_object('employment_status',old.employment_status,'department',old.department));
    return old;
  elsif tg_op='UPDATE' then
    new.updated_at=now();
    insert into public.monitor_hr_audit(record_id,action,actor_id,summary)
    values(new.id,tg_op,auth.uid(),jsonb_build_object('employment_status',new.employment_status,'department',new.department));
    return new;
  else
    insert into public.monitor_hr_audit(record_id,action,actor_id,summary)
    values(new.id,tg_op,auth.uid(),jsonb_build_object('employment_status',new.employment_status,'department',new.department));
    return new;
  end if;
end;
$$;
revoke all on function public.monitor_hr_audit_write() from public,anon,authenticated;
drop trigger if exists monitor_hr_staff_records_audit on public.monitor_hr_staff_records;
create trigger monitor_hr_staff_records_audit before insert or update or delete on public.monitor_hr_staff_records
for each row execute function public.monitor_hr_audit_write();

-- BI exposes only aggregates, never learner-level rows.
create or replace function public.monitor_bi_summary(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  days_window integer := greatest(1,least(coalesce(p_days,30),90));
  learners_total bigint;
  active_learners bigint;
  sessions_total bigint;
  assessments_total bigint;
  ai_total bigint;
  finance_totals jsonb;
begin
  if not public.main_has_permission('analytics.view') then
    raise exception 'Analytics permission is required' using errcode='42501';
  end if;
  select count(*) into learners_total from public.profiles where role='learner';
  select count(distinct learner_id) into active_learners from public.study_sessions where started_at >= now()-make_interval(days => days_window);
  select count(*) into sessions_total from public.study_sessions where started_at >= now()-make_interval(days => days_window);
  select count(*) into assessments_total from public.exercise_attempts where submitted_at >= now()-make_interval(days => days_window);
  select count(*) into ai_total from public.ai_generation_usage where created_at >= now()-make_interval(days => days_window);
  select coalesce(jsonb_agg(jsonb_build_object(
    'currency',currency,
    'income',income_total,
    'expenses',expense_total,
    'net',income_total-expense_total
  )),'[]'::jsonb) into finance_totals
  from (
    select currency,
      coalesce(sum(amount) filter(where entry_type='income' and status='posted'),0)::numeric(14,2) as income_total,
      coalesce(sum(amount) filter(where entry_type in ('expense','refund','payroll') and status='posted'),0)::numeric(14,2) as expense_total
    from public.monitor_finance_entries group by currency
  ) finance;
  return jsonb_build_object(
    'window_days',days_window,
    'learners_total',learners_total,
    'active_learners',active_learners,
    'study_sessions',sessions_total,
    'assessment_submissions',assessments_total,
    'ai_generations',ai_total,
    'finance_totals',finance_totals,
    'generated_at',now()
  );
end;
$$;
revoke all on function public.monitor_bi_summary(integer) from public,anon;
grant execute on function public.monitor_bi_summary(integer) to authenticated;
