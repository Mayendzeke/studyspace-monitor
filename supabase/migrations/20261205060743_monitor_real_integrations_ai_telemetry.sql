-- Production-only integration registry, encrypted provider credentials and real AI request telemetry.
-- Credentials are stored exclusively in Supabase Vault. No sample integration rows are inserted.

create table if not exists public.monitor_integration_checks (
  id uuid primary key default gen_random_uuid(),
  provider_key text not null check (provider_key in ('supabase_management','github_actions','supabase_backups')),
  check_type text not null check (check_type in ('connectivity','metrics','logs','backup_inventory','workflow_dispatch')),
  status text not null check (status in ('connected','degraded','error','not_configured','permission_missing')),
  checked_at timestamptz not null default now(),
  latency_ms integer check (latency_ms is null or latency_ms between 0 and 300000),
  http_status integer check (http_status is null or http_status between 100 and 599),
  details jsonb not null default '{}'::jsonb,
  checked_by uuid references auth.users(id) on delete set null
);
create index if not exists monitor_integration_checks_provider_time_idx
  on public.monitor_integration_checks(provider_key,checked_at desc);

alter table public.monitor_integration_checks enable row level security;
revoke all on public.monitor_integration_checks from public,anon,authenticated;
grant select on public.monitor_integration_checks to authenticated;
drop policy if exists monitor_integration_checks_read on public.monitor_integration_checks;
create policy monitor_integration_checks_read on public.monitor_integration_checks
for select to authenticated using (public.main_has_permission('integrations.view'));

create table if not exists public.monitor_ai_provider_events (
  id bigint generated always as identity primary key,
  function_name text not null check (function_name in ('mia-assistant','mia-monitor-assistant')),
  purpose text not null check (length(purpose) between 1 and 80),
  provider text not null check (length(provider) between 1 and 80),
  model text not null check (length(model) between 1 and 120),
  duration_ms integer check (duration_ms is null or duration_ms between 0 and 300000),
  succeeded boolean not null,
  fallback_used boolean not null default false,
  error_code text check (error_code is null or error_code in ('provider_unavailable','provider_rejected','rate_limited','timeout','invalid_output','configuration_missing','unknown')),
  created_at timestamptz not null default now()
);
create index if not exists monitor_ai_provider_events_created_idx
  on public.monitor_ai_provider_events(created_at desc);
create index if not exists monitor_ai_provider_events_provider_created_idx
  on public.monitor_ai_provider_events(provider,created_at desc);

alter table public.monitor_ai_provider_events enable row level security;
revoke all on public.monitor_ai_provider_events from public,anon,authenticated;
grant select on public.monitor_ai_provider_events to authenticated;
drop policy if exists monitor_ai_provider_events_read on public.monitor_ai_provider_events;
create policy monitor_ai_provider_events_read on public.monitor_ai_provider_events
for select to authenticated using (public.main_has_permission('ai.view'));

create or replace function public.monitor_ai_provider_summary(p_days integer default 7)
returns table (
  provider text, model text, purpose text, request_count bigint, successful_count bigint,
  failed_count bigint, fallback_count bigint, average_duration_ms integer,
  p95_duration_ms integer, last_event_at timestamptz
)
language plpgsql stable security definer
set search_path=public,auth
as $$
begin
  if not public.main_has_permission('ai.view') then
    raise exception 'AI health permission is required' using errcode='42501';
  end if;
  return query
  select e.provider,e.model,e.purpose,count(*)::bigint,
    count(*) filter(where e.succeeded)::bigint,
    count(*) filter(where not e.succeeded)::bigint,
    count(*) filter(where e.fallback_used)::bigint,
    round(avg(e.duration_ms))::integer,
    round((percentile_cont(0.95) within group(order by e.duration_ms))::numeric)::integer,
    max(e.created_at)
  from public.monitor_ai_provider_events e
  where e.created_at >= now()-make_interval(days=>greatest(1,least(coalesce(p_days,7),90)))
  group by e.provider,e.model,e.purpose
  order by max(e.created_at) desc;
end;
$$;
revoke all on function public.monitor_ai_provider_summary(integer) from public,anon;
grant execute on function public.monitor_ai_provider_summary(integer) to authenticated;

-- These Vault wrappers are service-role-only. The Edge Function separately authenticates
-- the Founder and enforces AAL2 before it invokes the write operation.
create or replace function public.monitor_store_integration_secret(p_name text,p_secret text,p_description text default '')
returns void
language plpgsql security definer
set search_path=public,auth,vault
as $$
declare existing_id uuid;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role is required' using errcode='42501';
  end if;
  if p_name not in ('studyspace_monitor_supabase_management_token','studyspace_monitor_github_actions_token') then
    raise exception 'Unsupported integration secret name' using errcode='22023';
  end if;
  if p_secret is null or length(p_secret)<20 or length(p_secret)>4096 then
    raise exception 'Integration credential length is invalid' using errcode='22023';
  end if;
  select id into existing_id from vault.decrypted_secrets where name=p_name limit 1;
  if existing_id is null then
    perform vault.create_secret(p_secret,p_name,left(coalesce(p_description,''),240),null);
  else
    perform vault.update_secret(existing_id,p_secret,p_name,left(coalesce(p_description,''),240),null);
  end if;
end;
$$;
revoke all on function public.monitor_store_integration_secret(text,text,text) from public,anon,authenticated;
grant execute on function public.monitor_store_integration_secret(text,text,text) to service_role;

create or replace function public.monitor_get_integration_secret(p_name text)
returns text
language plpgsql stable security definer
set search_path=public,auth,vault
as $$
declare result text;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role is required' using errcode='42501';
  end if;
  if p_name not in ('studyspace_monitor_supabase_management_token','studyspace_monitor_github_actions_token') then
    raise exception 'Unsupported integration secret name' using errcode='22023';
  end if;
  select secret into result from vault.decrypted_secrets where name=p_name limit 1;
  return result;
end;
$$;
revoke all on function public.monitor_get_integration_secret(text) from public,anon,authenticated;
grant execute on function public.monitor_get_integration_secret(text) to service_role;

-- The SOC mirrors account/security lifecycle events, not every routine product audit event.
create or replace function public.monitor_bridge_audit_event()
returns trigger
language plpgsql security definer
set search_path=public,auth
as $$
declare
  event_key text := lower(coalesce(new.event_type,''));
  severity_value text;
  status_value text;
begin
  if event_key !~ '(account_enrolled|enrolment_pin_created|student_access_pin_created|account_deletion_started|account_deleted|password_reset|password_changed|account_disabled|account_activated|unauthori[sz]ed|denied|failed|suspicious|blocked|invalid|revoked|deactivated|mfa|role_changed|permission_changed)' then
    return new;
  end if;
  severity_value := case
    when event_key ~ '(unauthori[sz]ed|denied|failed|suspicious|blocked|invalid)' then 'high'
    when event_key ~ '(revoked|disabled|deactivated|deleted|reset|password_changed)' then 'medium'
    else 'info'
  end;
  status_value := case when severity_value in ('high','medium') then 'open' else 'closed' end;
  insert into public.monitor_operations_records(
    module,record_type,title,description,status,severity,source,external_ref,occurred_at
  ) values (
    'security','security_event',left(new.event_type,180),
    'Automatically ingested from the Study Space security-relevant audit stream. Personal identifiers and raw event payloads are intentionally excluded.',
    status_value,severity_value,'studyspace-audit',new.id::text,coalesce(new.created_at,now())
  )
  on conflict do nothing;
  return new;
end;
$$;

delete from public.monitor_operations_records
where module='security' and source='studyspace-audit'
  and lower(title) !~ '(account_enrolled|enrolment_pin_created|student_access_pin_created|account_deletion_started|account_deleted|password_reset|password_changed|account_disabled|account_activated|unauthori[sz]ed|denied|failed|suspicious|blocked|invalid|revoked|deactivated|mfa|role_changed|permission_changed)';

insert into public.monitor_operations_records(
  module,record_type,title,description,status,severity,source,external_ref,occurred_at
)
select 'security','security_event',left(e.event_type,180),
  'Historical security-relevant event ingested from the Study Space audit stream. Personal identifiers and raw event payloads are intentionally excluded.',
  case
    when lower(e.event_type) ~ '(unauthori[sz]ed|denied|failed|suspicious|blocked|invalid|revoked|disabled|deactivated|deleted|reset|password_changed)' then 'open'
    else 'closed'
  end,
  case
    when lower(e.event_type) ~ '(unauthori[sz]ed|denied|failed|suspicious|blocked|invalid)' then 'high'
    when lower(e.event_type) ~ '(revoked|disabled|deactivated|deleted|reset|password_changed)' then 'medium'
    else 'info'
  end,
  'studyspace-audit',e.id::text,coalesce(e.created_at,now())
from public.audit_events e
where lower(e.event_type) ~ '(account_enrolled|enrolment_pin_created|student_access_pin_created|account_deletion_started|account_deleted|password_reset|password_changed|account_disabled|account_activated|unauthori[sz]ed|denied|failed|suspicious|blocked|invalid|revoked|deactivated|mfa|role_changed|permission_changed)'
on conflict do nothing;
