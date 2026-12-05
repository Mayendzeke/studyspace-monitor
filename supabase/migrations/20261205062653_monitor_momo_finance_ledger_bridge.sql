-- Link the existing Founder-verified MTN MoMo subscription workflow to the finance ledger.
-- No payment is created here: only a verified learner_subscription_activated audit event qualifies.

create unique index if not exists audit_events_subscription_payment_reference_uidx
  on public.audit_events ((details->>'payment_transaction_reference'))
  where event_type='learner_subscription_activated'
    and coalesce(details->>'payment_transaction_reference','') <> '';

create unique index if not exists monitor_finance_entries_momo_reference_uidx
  on public.monitor_finance_entries(reference)
  where reference like 'momo:%';

create or replace function public.monitor_sync_verified_subscription_payment()
returns trigger
language plpgsql
security definer
set search_path=public,auth
as $$
declare
  transaction_ref text;
  student_reference text;
  tier_value text;
  method_value text;
  currency_value text;
  amount_text text;
  amount_value numeric;
  expected_amount numeric;
  learner_student_id text;
  verified_by uuid;
begin
  if new.event_type <> 'learner_subscription_activated' then
    return new;
  end if;

  transaction_ref := btrim(coalesce(new.details->>'payment_transaction_reference',''));
  student_reference := btrim(coalesce(new.details->>'payment_reference',''));
  tier_value := btrim(coalesce(new.details->>'tier',''));
  method_value := btrim(coalesce(new.details->>'payment_method',''));
  currency_value := upper(btrim(coalesce(new.details->>'payment_currency','')));
  amount_text := btrim(coalesce(new.details->>'payment_amount_emalangeni',''));

  if new.target_type <> 'profile' or new.target_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
    raise exception 'Verified subscription payment must reference a learner profile';
  end if;
  if method_value <> 'MTN MoMo' or currency_value <> 'SZL' then
    raise exception 'Verified subscription payment method or currency is not supported';
  end if;
  if length(transaction_ref) < 4 or length(transaction_ref) > 120 then
    raise exception 'Verified subscription payment transaction reference is invalid';
  end if;
  if student_reference = '' then
    raise exception 'Verified subscription payment must include the learner Student ID reference';
  end if;
  if amount_text !~ '^[0-9]+([.][0-9]{1,2})?$' then
    raise exception 'Verified subscription payment amount is invalid';
  end if;
  amount_value := amount_text::numeric;
  expected_amount := case tier_value
    when 'Weekly' then 100
    when '2 Weeks' then 180
    when 'Monthly' then 350
    else null
  end;
  if expected_amount is null or amount_value <> expected_amount then
    raise exception 'Verified subscription payment amount does not match the configured plan price';
  end if;
  if new.actor_id is null or coalesce(new.details->>'payment_verified_by','') <> new.actor_id::text then
    raise exception 'Verified subscription payment actor does not match the audit actor';
  end if;

  select p.student_id into learner_student_id
  from public.profiles p
  where p.id=new.target_id::uuid and p.role='learner';
  if learner_student_id is null or learner_student_id <> student_reference then
    raise exception 'Verified subscription payment Student ID does not match the learner profile';
  end if;

  verified_by := new.actor_id;
  insert into public.monitor_finance_entries(
    entry_date,entry_type,category,description,amount,currency,status,reference,created_by,updated_by
  ) values (
    coalesce(new.created_at,now())::date,
    'income',
    'Subscription income',
    'Verified MTN MoMo subscription · '||tier_value||' · Student ID '||student_reference,
    amount_value,
    'SZL',
    'posted',
    'momo:'||transaction_ref,
    verified_by,
    verified_by
  )
  on conflict do nothing;

  return new;
end;
$$;

revoke all on function public.monitor_sync_verified_subscription_payment() from public,anon,authenticated;
drop trigger if exists monitor_sync_verified_subscription_payment_trigger on public.audit_events;
create trigger monitor_sync_verified_subscription_payment_trigger
after insert on public.audit_events
for each row execute function public.monitor_sync_verified_subscription_payment();

-- Idempotent historical reconciliation. The current audit stream contains no
-- subscription payment activations, so this inserts nothing until real receipts exist.
insert into public.monitor_finance_entries(
  entry_date,entry_type,category,description,amount,currency,status,reference,created_by,updated_by
)
select
  coalesce(e.created_at,now())::date,
  'income','Subscription income',
  'Verified MTN MoMo subscription · '||(e.details->>'tier')||' · Student ID '||(e.details->>'payment_reference'),
  (e.details->>'payment_amount_emalangeni')::numeric,
  'SZL','posted','momo:'||(e.details->>'payment_transaction_reference'),
  e.actor_id,e.actor_id
from public.audit_events e
join public.profiles p on p.id=e.target_id::uuid and p.role='learner'
where e.event_type='learner_subscription_activated'
  and e.target_type='profile'
  and e.target_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
  and e.details->>'payment_method'='MTN MoMo'
  and e.details->>'payment_currency'='SZL'
  and e.details->>'payment_reference'=p.student_id
  and e.details->>'payment_amount_emalangeni' ~ '^[0-9]+([.][0-9]{1,2})?$'
  and e.details->>'payment_transaction_reference' is not null
  and e.details->>'payment_transaction_reference' <> ''
  and (e.details->>'payment_amount_emalangeni')::numeric = case e.details->>'tier'
    when 'Weekly' then 100 when '2 Weeks' then 180 when 'Monthly' then 350 else null end
on conflict do nothing;

-- Preserve the verified actor when Finance entries are created by a trusted
-- server-side trigger where auth.uid() is intentionally absent.
create or replace function public.monitor_finance_audit_write()
returns trigger
language plpgsql
security definer
set search_path=public,auth
as $$
declare
  actor uuid;
begin
  if tg_op='DELETE' then
    actor := coalesce(auth.uid(),old.updated_by,old.created_by);
    insert into public.monitor_finance_audit(entry_id,action,actor_id,summary)
    values(old.id,tg_op,actor,jsonb_build_object('entry_type',old.entry_type,'amount',old.amount,'currency',old.currency,'status',old.status));
    return old;
  elsif tg_op='UPDATE' then
    new.updated_at=now();
    actor := coalesce(auth.uid(),new.updated_by,new.created_by);
    insert into public.monitor_finance_audit(entry_id,action,actor_id,summary)
    values(new.id,tg_op,actor,jsonb_build_object('entry_type',new.entry_type,'amount',new.amount,'currency',new.currency,'status',new.status));
    return new;
  else
    actor := coalesce(auth.uid(),new.created_by,new.updated_by);
    insert into public.monitor_finance_audit(entry_id,action,actor_id,summary)
    values(new.id,tg_op,actor,jsonb_build_object('entry_type',new.entry_type,'amount',new.amount,'currency',new.currency,'status',new.status));
    return new;
  end if;
end;
$$;
