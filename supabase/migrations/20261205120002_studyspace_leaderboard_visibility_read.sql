-- Expose only the signed-in learner's own leaderboard visibility setting.
begin;

create or replace function public.get_studyspace_leaderboard_visibility()
returns boolean
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_user uuid := (select auth.uid());
  v_visible boolean;
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('leaderboard_read', 10, 60);
  select pref.is_visible into v_visible
  from public.student_leaderboard_preferences pref
  where pref.learner_id = v_user;
  return coalesce(v_visible, false);
end;
$function$;

revoke all on function public.get_studyspace_leaderboard_visibility() from public, anon;
grant execute on function public.get_studyspace_leaderboard_visibility() to authenticated;

commit;

-- Rollback:
-- drop function if exists public.get_studyspace_leaderboard_visibility();
