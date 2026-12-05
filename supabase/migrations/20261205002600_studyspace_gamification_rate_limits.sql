-- Study Space gamification rate limiting.
-- Additive and reversible. Do not mark this migration applied until it has
-- been reviewed and deliberately applied through the approved deployment path.
begin;

create schema if not exists private;

create table if not exists private.studyspace_gamification_rate_limits (
  learner_id uuid not null references public.profiles(id) on delete cascade,
  action_key text not null check (
    action_key in ('game_start', 'game_submit', 'game_guess', 'leaderboard_read', 'badge_read', 'progress_read')
  ),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint studyspace_gamification_rate_limits_pkey primary key (learner_id, action_key)
);

create index if not exists studyspace_gamification_rate_limits_window_idx
  on private.studyspace_gamification_rate_limits(window_started_at);

alter table private.studyspace_gamification_rate_limits enable row level security;
revoke all on private.studyspace_gamification_rate_limits from public, anon, authenticated;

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
  if v_learner_id is null then
    raise exception 'Authentication is required';
  end if;

  if p_action_key is null or p_action_key not in (
    'game_start', 'game_submit', 'game_guess', 'leaderboard_read', 'badge_read', 'progress_read'
  ) then
    raise exception 'Invalid gamification rate-limit action';
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 60
     or p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 3600 then
    raise exception 'Invalid gamification rate-limit configuration';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id = v_learner_id
      and p.role = 'learner'
      and p.account_status = 'active'
  ) then
    raise exception 'An active learner account is required';
  end if;

  -- Serialize updates for this learner/action pair, including the first insert.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_learner_id::text || ':' || p_action_key, 0)
  );

  select r.window_started_at, r.request_count
    into v_window_started_at, v_request_count
  from private.studyspace_gamification_rate_limits r
  where r.learner_id = v_learner_id
    and r.action_key = p_action_key
  for update;

  if not found then
    insert into private.studyspace_gamification_rate_limits (
      learner_id, action_key, window_started_at, request_count
    ) values (v_learner_id, p_action_key, v_now, 1);
    return;
  end if;

  if v_window_started_at <= v_now - pg_catalog.make_interval(secs => p_window_seconds) then
    update private.studyspace_gamification_rate_limits
    set window_started_at = v_now, request_count = 1, updated_at = v_now
    where learner_id = v_learner_id and action_key = p_action_key;
    return;
  end if;

  if v_request_count >= p_limit then
    raise exception using
      errcode = 'P0001',
      message = 'Too many requests. Please wait before trying again.';
  end if;

  update private.studyspace_gamification_rate_limits
  set request_count = request_count + 1, updated_at = v_now
  where learner_id = v_learner_id and action_key = p_action_key;
end;
$function$;

revoke all on function private.enforce_studyspace_gamification_rate_limit(text, integer, integer)
  from public, anon, authenticated;

comment on table private.studyspace_gamification_rate_limits is
  'Private server-side fixed-window rate-limit counters for Study Space gamification RPCs.';

commit;

-- Rollback:
-- drop function if exists private.enforce_studyspace_gamification_rate_limit(text, integer, integer);
-- drop table if exists private.studyspace_gamification_rate_limits;
