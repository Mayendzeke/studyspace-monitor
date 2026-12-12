create table if not exists public.studyspace_book_founder_attestations (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.studyspace_books(id) on delete restrict,
  reviewer_id uuid not null references public.studyspace_educator_reviewers(id) on delete restrict,
  reviewer_name_snapshot text not null check (char_length(btrim(reviewer_name_snapshot)) between 2 and 120),
  attestation_type text not null default 'founder_reported_verbal_educator_approval'
    check (attestation_type = 'founder_reported_verbal_educator_approval'),
  scopes text[] not null default array['manuscript','assessment']::text[]
    check (scopes @> array['manuscript','assessment']::text[] and cardinality(scopes)=2),
  recommendation text not null default 'approve' check (recommendation='approve'),
  attestation_statement text not null check (char_length(btrim(attestation_statement)) between 30 and 3000),
  evidence_reference text not null check (char_length(btrim(evidence_reference)) between 8 and 1000),
  credential_status_at_attestation text not null default 'not_verified',
  recorded_by uuid not null references auth.users(id) on delete restrict,
  attested_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique(book_id, reviewer_id, attestation_type)
);

alter table public.studyspace_book_founder_attestations enable row level security;
revoke all on public.studyspace_book_founder_attestations from anon, authenticated;
grant select on public.studyspace_book_founder_attestations to authenticated;
drop policy if exists founder_read_book_attestations on public.studyspace_book_founder_attestations;
create policy founder_read_book_attestations
on public.studyspace_book_founder_attestations
for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and p.account_status = 'active'
      and (auth.jwt() ->> 'aal') = 'aal2'
  )
);

insert into public.studyspace_book_founder_attestations (
  book_id, reviewer_id, reviewer_name_snapshot, scopes, recommendation,
  attestation_statement, evidence_reference, credential_status_at_attestation,
  recorded_by, attested_at
)
select
  b.id,
  r.id,
  r.full_name,
  array['manuscript','assessment']::text[],
  'approve',
  'Founder attests that the educator personally reviewed the complete manuscript and all 60 chapter questions for this title, and verbally gave approval without requesting changes. This is a Founder-reported verbal approval record, not an educator-authored or educator-signed review. It does not verify the educator credentials or replace the formal seven-criterion manuscript and assessment reviews.',
  'Founder confirmation in conversation dated 2026-12-12; verbal approval confirmed by Founder.',
  'not_verified',
  p.id,
  '2026-12-12 00:00:00+02'::timestamptz
from public.studyspace_books b
cross join public.studyspace_educator_reviewers r
cross join lateral (
  select id from public.profiles where role='admin' and account_status='active' order by created_at asc limit 1
) p
where b.slug in ('nala-and-the-wind-map','the-lantern-ledger','the-river-remembers','tiko-and-the-rain-drum')
  and r.email='miliswamkhatshwa266@gmail.com'
on conflict (book_id, reviewer_id, attestation_type) do update set
  reviewer_name_snapshot=excluded.reviewer_name_snapshot,
  scopes=excluded.scopes,
  recommendation=excluded.recommendation,
  attestation_statement=excluded.attestation_statement,
  evidence_reference=excluded.evidence_reference,
  credential_status_at_attestation=excluded.credential_status_at_attestation,
  recorded_by=excluded.recorded_by,
  attested_at=excluded.attested_at;
