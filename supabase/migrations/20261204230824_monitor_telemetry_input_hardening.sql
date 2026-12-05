-- Keep browser telemetry low-risk: allow only known Monitor page labels and server-defined error categories.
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
declare
  recent_count integer;
  safe_detail text;
begin
  if auth.uid() is null or not public.main_has_permission('monitor.access') then
    raise exception 'Monitor access is required' using errcode='42501';
  end if;
  if p_event_type not in ('navigation','client_error','unhandled_rejection','page_load') then
    raise exception 'Unsupported telemetry event' using errcode='22023';
  end if;
  if p_route not in (
    'Overview','Operations Center','Access control','Today''s Session','Learners','Labs','Timetable','Messages',
    'Guardian verification','Subscriptions','MIΛ','Content Studio','Learning materials','Classroom Studio',
    'Access PINs','Academic progress','Learning engagement','Student activity','Testimonials','Education directory','Settings'
  ) then
    raise exception 'Unknown Monitor route' using errcode='22023';
  end if;
  if p_duration_ms is not null and p_duration_ms not between 0 and 120000 then
    raise exception 'Telemetry duration is outside the allowed range' using errcode='22023';
  end if;
  select count(*) into recent_count from public.monitor_client_telemetry
  where actor_id=auth.uid() and created_at > now()-interval '1 minute';
  if recent_count >= 60 then
    raise exception 'Telemetry rate limit exceeded' using errcode='42900';
  end if;
  safe_detail := case p_event_type
    when 'client_error' then 'Runtime exception'
    when 'unhandled_rejection' then 'Unhandled promise rejection'
    else null
  end;
  insert into public.monitor_client_telemetry(actor_id,event_type,route,duration_ms,detail)
  values(auth.uid(),p_event_type,p_route,p_duration_ms,safe_detail);
end;
$$;
revoke all on function public.monitor_capture_client_telemetry(text,text,integer,text) from public,anon;
grant execute on function public.monitor_capture_client_telemetry(text,text,integer,text) to authenticated;
