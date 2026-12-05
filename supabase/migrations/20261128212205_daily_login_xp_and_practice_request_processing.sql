-- Add a recoverable assessment queue status and one authenticated daily XP award.
alter table public.learner_practice_requests drop constraint if exists learner_practice_requests_status_check;
alter table public.learner_practice_requests add constraint learner_practice_requests_status_check
  check (status = any (array['queued','processing','waiting_for_material','waiting_for_study_pack','ready','failed','cancelled']::text[]));

alter table public.student_xp_events drop constraint if exists student_xp_events_event_type_check;
alter table public.student_xp_events add constraint student_xp_events_event_type_check
  check (event_type = any (array['profile_completed','assessment_completed','assessment_passed','study_session_completed','flashcard_review','task_completed','referral_qualified','streak_milestone','admin_adjustment','daily_login']::text[]));

create or replace function public.claim_studyspace_daily_login_reward()
returns table(awarded boolean, points integer, total_xp bigint, activity_date date)
language plpgsql security definer set search_path = public, private, pg_temp
as $$
declare
  v_user uuid := (select auth.uid());
  v_date date := timezone('Africa/Mbabane', now())::date;
  v_rows integer := 0;
  v_total bigint := 0;
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active student account is required';
  end if;
  perform 1 from public.profiles where id=v_user and role='learner' and account_status='active' for update;
  if not found then raise exception 'An active student account is required'; end if;

  insert into public.student_xp_events(learner_id,event_key,event_type,points,metadata)
  values(v_user,'daily-login:'||v_date::text,'daily_login',5,jsonb_build_object('activity_date',v_date,'milestone','daily_login'))
  on conflict(learner_id,event_key) do nothing;
  get diagnostics v_rows = row_count;
  if v_rows > 0 then perform private.record_studyspace_daily_activity(v_user,v_date,0,0,0,0); end if;

  select greatest(0,coalesce(sum(e.points),0))::bigint into v_total
  from public.student_xp_events e where e.learner_id=v_user;
  return query select (v_rows>0),case when v_rows>0 then 5 else 0 end,v_total,v_date;
end;
$$;
revoke all on function public.claim_studyspace_daily_login_reward() from public,anon;
grant execute on function public.claim_studyspace_daily_login_reward() to authenticated;
