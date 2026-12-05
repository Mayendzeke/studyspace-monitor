alter table public.profiles
  add column if not exists referral_access_bonus_days integer not null default 0;

alter table public.profiles
  drop constraint if exists profiles_referral_access_bonus_days_check;
alter table public.profiles
  add constraint profiles_referral_access_bonus_days_check
  check (referral_access_bonus_days between 0 and 3650);

create table if not exists public.student_referral_rewards (
  id uuid primary key default gen_random_uuid(),
  referral_id uuid not null references public.student_referrals(id) on delete cascade,
  learner_id uuid not null references public.profiles(id) on delete cascade,
  recipient_role text not null check (recipient_role in ('referrer','referred')),
  reward_type text not null check (reward_type in ('xp','access_days')),
  reward_value integer not null check (reward_value > 0 and reward_value <= 1000),
  created_at timestamptz not null default now(),
  constraint student_referral_rewards_referral_learner_unique unique (referral_id, learner_id)
);

alter table public.student_referral_rewards enable row level security;
drop policy if exists student_referral_rewards_read_own on public.student_referral_rewards;
create policy student_referral_rewards_read_own
  on public.student_referral_rewards
  for select to authenticated
  using ((select auth.uid()) = learner_id);

revoke all on public.student_referral_rewards from anon, authenticated;
grant select on public.student_referral_rewards to authenticated;

create index if not exists student_referral_rewards_learner_created_idx
  on public.student_referral_rewards (learner_id, created_at desc);
create index if not exists student_referral_rewards_referral_idx
  on public.student_referral_rewards (referral_id);

create or replace function public.is_active_studyspace_learner()
returns boolean
language sql
stable
set search_path = ''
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
          and subscription_expires_at
            + make_interval(days => coalesce(referral_access_bonus_days, 0)) > now()
        )
        or
        (
          subscription_tier is null
          and trial_started_at is not null
          and trial_started_at <= now()
          and trial_expires_at is not null
          and trial_expires_at
            + make_interval(days => coalesce(referral_access_bonus_days, 0)) > now()
        )
      )
  );
$function$;

create or replace function private.qualify_studyspace_referral(p_referred_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_referral public.student_referrals%rowtype;
  v_profile public.profiles%rowtype;
  v_recipient_id uuid;
  v_recipient_role text;
  v_roll integer;
  v_reward_type text;
  v_reward_value integer;
  v_reward_id uuid;
begin
  select *
    into v_profile
    from public.profiles
   where id = p_referred_id
     and role = 'learner'
     and account_status = 'active'
     and btrim(institution) <> ''
     and btrim(education_level) <> ''
     and btrim(grade) <> ''
     and btrim(curriculum) <> '';

  if not found then
    return;
  end if;

  update public.student_referrals
     set status = 'qualified',
         qualified_at = now()
   where referred_id = p_referred_id
     and status = 'pending'
  returning * into v_referral;

  if not found then
    return;
  end if;

  for v_recipient_id, v_recipient_role in
    select v_referral.referrer_id, 'referrer'::text
    union all
    select v_referral.referred_id, 'referred'::text
  loop
    v_roll := floor(random() * 100)::integer;

    if v_roll < 10 then
      v_reward_type := 'access_days';
      v_reward_value := 30;
    elsif v_roll < 55 then
      v_reward_type := 'xp';
      v_reward_value := 300;
    elsif v_roll < 85 then
      v_reward_type := 'xp';
      v_reward_value := 500;
    else
      v_reward_type := 'xp';
      v_reward_value := 1000;
    end if;

    insert into public.student_referral_rewards (
      referral_id, learner_id, recipient_role, reward_type, reward_value
    )
    values (
      v_referral.id, v_recipient_id, v_recipient_role, v_reward_type, v_reward_value
    )
    on conflict (referral_id, learner_id) do nothing
    returning id into v_reward_id;

    if v_reward_id is null then
      continue;
    end if;

    if v_reward_type = 'xp' then
      insert into public.student_xp_events (
        learner_id, event_key, event_type, points, metadata
      )
      values (
        v_recipient_id,
        'referral-surprise:' || v_referral.id::text || ':' || v_recipient_role,
        'referral_qualified',
        v_reward_value,
        jsonb_build_object(
          'referral_id', v_referral.id,
          'reward_id', v_reward_id,
          'recipient_role', v_recipient_role,
          'reward_type', v_reward_type,
          'milestone', 'qualified_referral'
        )
      )
      on conflict (learner_id, event_key) do nothing;
    else
      update public.profiles
         set referral_access_bonus_days = least(3650, referral_access_bonus_days + v_reward_value),
             updated_at = now()
       where id = v_recipient_id;
    end if;
  end loop;
end;
$function$;

revoke all on function private.qualify_studyspace_referral(uuid) from public, anon, authenticated;
