-- Verified MTN MoMo receipt rows are immutable from authenticated Finance clients.
-- Corrections are represented by separate refund/adjustment entries, preserving the receipt audit trail.

drop policy if exists monitor_finance_entries_insert on public.monitor_finance_entries;
create policy monitor_finance_entries_insert on public.monitor_finance_entries
for insert to authenticated
with check (
  public.main_has_permission('finance.manage')
  and created_by=auth.uid()
  and updated_by=auth.uid()
  and coalesce(reference,'') not like 'momo:%'
);

drop policy if exists monitor_finance_entries_update on public.monitor_finance_entries;
create policy monitor_finance_entries_update on public.monitor_finance_entries
for update to authenticated
using (
  public.main_has_permission('finance.manage')
  and coalesce(reference,'') not like 'momo:%'
)
with check (
  public.main_has_permission('finance.manage')
  and updated_by=auth.uid()
  and coalesce(reference,'') not like 'momo:%'
);

drop policy if exists monitor_finance_entries_delete on public.monitor_finance_entries;
create policy monitor_finance_entries_delete on public.monitor_finance_entries
for delete to authenticated
using (
  public.main_has_permission('finance.manage')
  and coalesce(reference,'') not like 'momo:%'
);
