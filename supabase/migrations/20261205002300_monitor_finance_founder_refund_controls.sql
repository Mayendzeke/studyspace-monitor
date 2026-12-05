-- Refunds are exceptional and require Founder approval plus a documented reason and reference.
drop policy if exists monitor_finance_entries_insert on public.monitor_finance_entries;
create policy monitor_finance_entries_insert on public.monitor_finance_entries
for insert to authenticated
with check (
  public.main_has_permission('finance.manage')
  and created_by=auth.uid()
  and updated_by=auth.uid()
  and coalesce(reference,'') not like 'momo:%'
  and lower(btrim(category)) not like '%subscription%'
  and (
    entry_type <> 'refund'
    or (public.main_is_founder() and length(btrim(coalesce(description,''))) >= 12 and coalesce(reference,'') <> '')
  )
);

drop policy if exists monitor_finance_entries_update on public.monitor_finance_entries;
create policy monitor_finance_entries_update on public.monitor_finance_entries
for update to authenticated
using (
  public.main_has_permission('finance.manage')
  and coalesce(reference,'') not like 'momo:%'
  and lower(btrim(category)) not like '%subscription%'
  and (entry_type <> 'refund' or public.main_is_founder())
)
with check (
  public.main_has_permission('finance.manage')
  and updated_by=auth.uid()
  and coalesce(reference,'') not like 'momo:%'
  and lower(btrim(category)) not like '%subscription%'
  and (
    entry_type <> 'refund'
    or (public.main_is_founder() and length(btrim(coalesce(description,''))) >= 12 and coalesce(reference,'') <> '')
  )
);

drop policy if exists monitor_finance_entries_delete on public.monitor_finance_entries;
create policy monitor_finance_entries_delete on public.monitor_finance_entries
for delete to authenticated
using (
  public.main_has_permission('finance.manage')
  and coalesce(reference,'') not like 'momo:%'
  and lower(btrim(category)) not like '%subscription%'
  and (entry_type <> 'refund' or public.main_is_founder())
);
