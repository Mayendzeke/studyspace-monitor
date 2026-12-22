-- Study Space durable worker execution, retry recovery and Monitor reliability visibility.

create table if not exists public.monitor_platform_job_runs (
  id uuid primary key default gen_random_uuid(),
  job_key text not null,
  status text not null check (status in ('running','succeeded','retry_wait','failed','skipped')),
  attempt integer not null default 0 check (attempt >= 0),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  duration_ms integer check (duration_ms is null or duration_ms between 0 and 300000),
  items_claimed integer not null default 0 check (items_claimed >= 0),
  items_processed integer not null default 0 check (items_processed >= 0),
  items_failed integer not null default 0 check (items_failed >= 0),
  error_code text,
  error_detail text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists monitor_platform_job_runs_job_started_idx
  on public.monitor_platform_job_runs(job_key, started_at desc);
create index if not exists monitor_platform_job_runs_status_started_idx
  on public.monitor_platform_job_runs(status, started_at desc);

alter table public.monitor_platform_job_runs enable row level security;
drop policy if exists monitor_platform_job_runs_read on public.monitor_platform_job_runs;
create policy monitor_platform_job_runs_read
  on public.monitor_platform_job_runs
  for select to authenticated
  using (public.main_has_permission('telemetry.view'));
grant select on public.monitor_platform_job_runs to authenticated;
revoke all on public.monitor_platform_job_runs from anon;
revoke insert, update, delete on public.monitor_platform_job_runs from anon, authenticated;
grant select, insert, update on public.monitor_platform_job_runs to service_role;

create table if not exists public.monitor_platform_reliability_events (
  id bigint generated always as identity primary key,
  event_key text not null unique,
  job_key text not null,
  event_type text not null,
  severity text not null check (severity in ('info','low','medium','high','critical')),
  status text not null default 'open' check (status in ('open','resolved')),
  title text not null,
  detail text not null default '',
  source text not null,
  http_status integer,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  details jsonb not null default '{}'::jsonb
);

create index if not exists monitor_platform_reliability_events_status_time_idx
  on public.monitor_platform_reliability_events(status, occurred_at desc);
create index if not exists monitor_platform_reliability_events_job_time_idx
  on public.monitor_platform_reliability_events(job_key, occurred_at desc);

alter table public.monitor_platform_reliability_events enable row level security;
drop policy if exists monitor_platform_reliability_events_read on public.monitor_platform_reliability_events;
create policy monitor_platform_reliability_events_read
  on public.monitor_platform_reliability_events
  for select to authenticated
  using (public.main_has_permission('telemetry.view'));
grant select on public.monitor_platform_reliability_events to authenticated;
revoke all on public.monitor_platform_reliability_events from anon;
revoke insert, update, delete on public.monitor_platform_reliability_events from anon, authenticated;
grant select, insert, update on public.monitor_platform_reliability_events to service_role;
grant usage, select on sequence public.monitor_platform_reliability_events_id_seq to service_role;

comment on table public.monitor_platform_job_runs is
  'Server-side work-unit history. A run is written only after a work item has been atomically claimed; an empty cron tick is not reported as completed work.';
comment on table public.monitor_platform_reliability_events is
  'Deduplicated platform reliability incidents captured by scheduled workers and the database-side HTTP response sweep.';

-- Atomic, one-at-a-time claim. A worker can reclaim a row left in mia_generating
-- only after its three-minute lease expires. FOR UPDATE SKIP LOCKED prevents duplicates.
create or replace function public.claim_next_studyspace_homework_fallback()
returns setof public.homework_help_requests
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  return query
  with candidate as (
    select request.id
      from public.homework_help_requests as request
     where request.fallback_attempts < 5
       and (
         (request.status = 'waiting_for_teacher' and request.fallback_due_at <= now())
         or
         (request.status = 'mia_generating' and request.updated_at <= now() - interval '3 minutes')
       )
       and exists (
         select 1
           from public.profiles as learner
          where learner.id = request.learner_id
            and learner.role = 'learner'
            and learner.account_status = 'active'
            and learner.date_of_birth is not null
            and extract(year from age((now() at time zone 'Africa/Mbabane')::date, learner.date_of_birth)) >= 9
       )
     order by request.fallback_due_at asc, request.created_at asc
     limit 1
     for update of request skip locked
  )
  update public.homework_help_requests as request
     set status = 'mia_generating',
         fallback_attempts = request.fallback_attempts + 1,
         updated_at = now()
    from candidate
   where request.id = candidate.id
  returning request.*;
end;
$function$;

revoke all on function public.claim_next_studyspace_homework_fallback() from public, anon, authenticated;
grant execute on function public.claim_next_studyspace_homework_fallback() to service_role;

comment on function public.claim_next_studyspace_homework_fallback() is
  'Service-only atomic one-item lease claim for the scheduled learner homework AI fallback. Reclaims stale generating work after three minutes, respects the five-attempt limit and learner eligibility.';

-- Capture pg_net failures after the request completes. The unique external key prevents
-- repeated sweeps from creating duplicate incidents.
create table if not exists private.studyspace_reliability_http_requests (
  request_id bigint primary key,
  job_key text not null,
  created_at timestamptz not null default now()
);
revoke all on private.studyspace_reliability_http_requests from public, anon, authenticated;

create or replace function private.capture_studyspace_http_failures()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, private, net
as $function$
declare
  v_inserted integer := 0;
begin
  insert into public.monitor_platform_reliability_events(
    event_key, job_key, event_type, severity, status, title, detail, source,
    http_status, occurred_at, details
  )
  select
    'pg-net-http:' || request.request_id::text,
    request.job_key,
    case when response.id is null then 'scheduled_http_no_response' else 'scheduled_http_failure' end,
    case when response.status_code >= 500 or coalesce(response.timed_out, false) or response.id is null then 'high' else 'medium' end,
    'open',
    case
      when response.id is null then 'Scheduled homework worker did not return an HTTP response'
      when coalesce(response.timed_out, false) then 'Scheduled homework worker request timed out'
      when response.status_code is null then 'Scheduled homework worker did not return an HTTP status'
      else 'Scheduled homework worker returned HTTP ' || response.status_code::text
    end,
    left(coalesce(response.error_msg, ''), 250),
    'supabase-pg-net',
    response.status_code,
    coalesce(response.created, request.created_at),
    jsonb_build_object(
      'request_id', request.request_id,
      'timed_out', coalesce(response.timed_out, false),
      'error_message', left(coalesce(response.error_msg, ''), 250),
      'no_response_after_seconds', case when response.id is null then extract(epoch from (now() - request.created_at))::integer else null end
    )
  from private.studyspace_reliability_http_requests as request
  left join net._http_response as response on response.id = request.request_id
  where (
    response.id is not null and (
      coalesce(response.timed_out, false)
      or response.status_code is null
      or response.status_code >= 500
    )
  ) or (
    response.id is null
    and request.created_at <= now() - interval '3 minutes'
  )
  on conflict (event_key) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$function$;

revoke all on function private.capture_studyspace_http_failures() from public, anon, authenticated;

-- Expired in-progress chapter sessions retain their saved parts but are marked abandoned,
-- making the next retry explicit and preventing stale records from appearing active forever.
create or replace function private.recover_expired_studyspace_chapter_sessions()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
declare
  v_recovered integer := 0;
begin
  update public.studyspace_book_chapter_generation_sessions
     set status = 'abandoned',
         updated_at = now()
   where status = 'in_progress'
     and expires_at <= now();

  get diagnostics v_recovered = row_count;

  if v_recovered > 0 then
    insert into public.monitor_platform_reliability_events(
      event_key, job_key, event_type, severity, status, title, detail, source,
      occurred_at, details
    ) values (
      'expired-book-generation-sessions:' || to_char(date_trunc('hour', now()), 'YYYYMMDDHH24'),
      'studyspace-book-generation',
      'stale_generation_recovery',
      'medium',
      'open',
      'Expired book-generation checkpoints were recovered',
      v_recovered::text || ' expired in-progress chapter checkpoint(s) were marked abandoned. Saved private sections were preserved.',
      'supabase-database-cron',
      now(),
      jsonb_build_object('sessions_recovered', v_recovered)
    )
    on conflict (event_key) do nothing;
  end if;

  return v_recovered;
end;
$function$;

revoke all on function private.recover_expired_studyspace_chapter_sessions() from public, anon, authenticated;

-- Retention for the monitoring layer. Work-item and learner records are not deleted here.
create or replace function private.prune_studyspace_reliability_history()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
begin
  delete from public.monitor_platform_job_runs where created_at < now() - interval '60 days';
  delete from public.monitor_platform_reliability_events where created_at < now() - interval '180 days';
  delete from private.studyspace_reliability_http_requests where created_at < now() - interval '30 days';
end;
$function$;

revoke all on function private.prune_studyspace_reliability_history() from public, anon, authenticated;

-- A worker that dies on its fifth claim must not leave a request locked forever.
create or replace function private.recover_stale_studyspace_homework_requests()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
declare
  v_recovered integer := 0;
begin
  update public.homework_help_requests
     set status = 'mia_failed',
         last_fallback_error = coalesce(nullif(last_fallback_error, ''), 'The homework worker lease expired after the maximum number of attempts. Teacher support remains available.'),
         updated_at = now()
   where status = 'mia_generating'
     and fallback_attempts >= 5
     and updated_at <= now() - interval '3 minutes';

  get diagnostics v_recovered = row_count;
  if v_recovered > 0 then
    insert into public.monitor_platform_reliability_events(
      event_key, job_key, event_type, severity, status, title, detail, source,
      occurred_at, details
    ) values (
      'homework-stale-terminal-recovery:' || to_char(date_trunc('hour', now()), 'YYYYMMDDHH24'),
      'studyspace-homework-fallbacks',
      'stale_work_item_recovered',
      'high',
      'open',
      'Homework requests exceeded the worker lease and retry budget',
      v_recovered::text || ' stale request(s) were moved to the terminal failure state. Teacher support remains available.',
      'supabase-database-cron',
      now(),
      jsonb_build_object('requests_recovered', v_recovered)
    )
    on conflict (event_key) do nothing;
  end if;
  return v_recovered;
end;
$function$;
revoke all on function private.recover_stale_studyspace_homework_requests() from public, anon, authenticated;

-- Run the HTTP scheduler every minute. The Edge Function now claims one item and responds
-- immediately while the bounded AI task continues in EdgeRuntime.waitUntil().
select cron.unschedule(jobid)
  from cron.job
 where jobname = 'studyspace-homework-fallbacks';

select cron.schedule(
  'studyspace-homework-fallbacks',
  '* * * * *',
  $cron$
    with dispatched as (
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name = 'studyspace_homework_project_url') || '/functions/v1/process-homework-fallbacks',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'studyspace_homework_publishable_key'),
          'x-studyspace-cron-token', (select decrypted_secret from vault.decrypted_secrets where name = 'studyspace_homework_cron_token')
        ),
        body := '{"source":"supabase-cron"}'::jsonb,
        timeout_milliseconds := 8000
      ) as request_id
    )
    insert into private.studyspace_reliability_http_requests(request_id, job_key)
    select request_id, 'studyspace-homework-fallbacks' from dispatched
    on conflict (request_id) do nothing;
  $cron$
);

select cron.unschedule(jobid)
  from cron.job
 where jobname in (
   'studyspace-reliability-http-sweep',
   'studyspace-generation-session-recovery',
   'studyspace-stale-homework-recovery',
   'studyspace-reliability-retention'
 );

select cron.schedule(
  'studyspace-reliability-http-sweep',
  '*/5 * * * *',
  'select private.capture_studyspace_http_failures();'
);

select cron.schedule(
  'studyspace-generation-session-recovery',
  '*/15 * * * *',
  'select private.recover_expired_studyspace_chapter_sessions();'
);

select cron.schedule(
  'studyspace-stale-homework-recovery',
  '*/5 * * * *',
  'select private.recover_stale_studyspace_homework_requests();'
);

select cron.schedule(
  'studyspace-reliability-retention',
  '0 2 * * *',
  'select private.prune_studyspace_reliability_history();'
);
