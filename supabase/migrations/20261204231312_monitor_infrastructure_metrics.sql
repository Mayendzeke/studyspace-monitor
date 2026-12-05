-- Safe aggregate infrastructure metrics from the shared PostgreSQL instance.
create or replace function public.monitor_infrastructure_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  stats record;
  active_sessions bigint;
  cache_ratio numeric;
begin
  if not public.main_has_permission('infrastructure.view') then
    raise exception 'Infrastructure permission is required' using errcode='42501';
  end if;
  select xact_commit,xact_rollback,blks_hit,blks_read,deadlocks,stats_reset
  into stats
  from pg_stat_database
  where datname=current_database();

  select count(*) into active_sessions
  from pg_stat_activity
  where datname=current_database() and state='active';

  cache_ratio := case
    when coalesce(stats.blks_hit,0)+coalesce(stats.blks_read,0)=0 then null
    else round((stats.blks_hit::numeric/(stats.blks_hit+stats.blks_read))*100,2)
  end;

  return jsonb_build_object(
    'database_name',current_database(),
    'database_size_bytes',pg_database_size(current_database()),
    'active_sessions',active_sessions,
    'transactions_committed',coalesce(stats.xact_commit,0),
    'transactions_rolled_back',coalesce(stats.xact_rollback,0),
    'buffer_cache_hit_percent',cache_ratio,
    'deadlocks',coalesce(stats.deadlocks,0),
    'statistics_reset_at',stats.stats_reset,
    'sampled_at',now()
  );
end;
$$;
revoke all on function public.monitor_infrastructure_summary() from public,anon;
grant execute on function public.monitor_infrastructure_summary() to authenticated;
