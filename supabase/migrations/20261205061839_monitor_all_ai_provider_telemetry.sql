-- Expand provider telemetry to every live AI execution path used by Study Space.
alter table public.monitor_ai_provider_events
  drop constraint if exists monitor_ai_provider_events_function_name_check;
alter table public.monitor_ai_provider_events
  add constraint monitor_ai_provider_events_function_name_check
  check (function_name in (
    'mia-assistant','mia-monitor-assistant','generate-homework','generate-lesson-recap',
    'lab-learning-engine','study-material-engine','process-homework-fallbacks'
  ));
