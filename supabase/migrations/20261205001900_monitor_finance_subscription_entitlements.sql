-- Finance can see aggregate paid-plan entitlements without exposing learner identities.
create or replace function public.monitor_finance_subscription_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path=public,auth
as $$
declare
  summary jsonb;
begin
  if not public.main_has_permission('finance.view') then
    raise exception 'Finance view permission is required' using errcode='42501';
  end if;

  with normalized as (
    select
      case lower(btrim(subscription_tier))
        when 'weekly' then 'Weekly'
        when '2 weeks' then '2 Weeks'
        when 'monthly' then 'Monthly'
        else 'Other legacy plan'
      end as tier,
      account_status,
      subscription_expires_at
    from public.profiles
    where role='learner' and subscription_tier is not null
  ),
  tier_counts as (
    select tier,
      count(*) filter(where account_status='active' and subscription_expires_at>now())::bigint as active,
      count(*) filter(where subscription_expires_at<=now())::bigint as expired,
      count(*) filter(where subscription_expires_at is null)::bigint as missing_expiry
    from normalized
    group by tier
  )
  select jsonb_build_object(
    'active_paid',coalesce((select count(*) from normalized where account_status='active' and subscription_expires_at>now()),0),
    'expired_paid',coalesce((select count(*) from normalized where subscription_expires_at<=now()),0),
    'missing_expiry',coalesce((select count(*) from normalized where subscription_expires_at is null),0),
    'no_paid_plan',coalesce((select count(*) from public.profiles where role='learner' and subscription_tier is null),0),
    'by_tier',coalesce((select jsonb_agg(jsonb_build_object('tier',tier,'active',active,'expired',expired,'missing_expiry',missing_expiry) order by tier) from tier_counts),'[]'::jsonb)
  ) into summary;

  return summary;
end;
$$;
revoke all on function public.monitor_finance_subscription_summary() from public,anon;
grant execute on function public.monitor_finance_subscription_summary() to authenticated;
