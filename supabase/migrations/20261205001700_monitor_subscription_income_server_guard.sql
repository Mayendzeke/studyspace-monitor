-- Only the verified audit bridge may create Subscription income rows.
drop policy if exists monitor_finance_entries_insert on public.monitor_finance_entries;
create policy monitor_finance_entries_insert on public.monitor_finance_entries
for insert to authenticated
with check (
  public.main_has_permission('finance.manage')
  and created_by=auth.uid()
  and updated_by=auth.uid()
  and coalesce(reference,'') not like 'momo:%'
  and lower(btrim(category)) <> 'subscription income'
);

drop policy if exists monitor_finance_entries_update on public.monitor_finance_entries;
create policy monitor_finance_entries_update on public.monitor_finance_entries
for update to authenticated
using (
  public.main_has_permission('finance.manage')
  and coalesce(reference,'') not like 'momo:%'
  and lower(btrim(category)) <> 'subscription income'
)
with check (
  public.main_has_permission('finance.manage')
  and updated_by=auth.uid()
  and coalesce(reference,'') not like 'momo:%'
  and lower(btrim(category)) <> 'subscription income'
);

drop policy if exists monitor_finance_entries_delete on public.monitor_finance_entries;
create policy monitor_finance_entries_delete on public.monitor_finance_entries
for delete to authenticated
using (
  public.main_has_permission('finance.manage')
  and coalesce(reference,'') not like 'momo:%'
  and lower(btrim(category)) <> 'subscription income'
);
