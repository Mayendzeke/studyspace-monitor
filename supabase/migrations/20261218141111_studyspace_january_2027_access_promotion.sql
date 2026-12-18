-- Complimentary learner access through 31 January 2027, 23:59 in Africa/Mbabane.
-- Keep all existing identity, age, terms and account-status safeguards intact.
create or replace function public.is_active_studyspace_learner()
returns boolean
language sql
stable
set search_path to ''
as $function$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'learner'
      and account_status = 'active'
      and date_of_birth is not null
      and extract(year from age((now() at time zone 'Africa/Mbabane')::date, date_of_birth)) >= 9
      and terms_accepted_at is not null
      and terms_version in ('2026-11-09-v8', '2026-11-24-v9')
      and (
        (
          subscription_tier is not null
          and subscription_expires_at is not null
          and subscription_expires_at > now()
        )
        or
        (
          subscription_tier is null
          and trial_started_at is not null
          and trial_started_at <= now()
          and trial_expires_at is not null
          and trial_expires_at > now()
        )
        or now() < timestamptz '2027-02-01 00:00:00+02'
      )
  );
$function$;

comment on function public.is_active_studyspace_learner() is
  'Active, age-verified learners with current terms and a paid plan, trial, or temporary complimentary access through 2027-01-31 23:59 Africa/Mbabane. Age, account-status and consent gates remain mandatory.';
