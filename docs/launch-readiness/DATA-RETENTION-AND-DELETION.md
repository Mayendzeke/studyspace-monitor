# Study Space Data Retention & Deletion Procedure

**Status:** Proposed operational standard — not yet verified as implemented.

## 1. Request channels

The student Account Security screen now provides a request-intake panel that prepares an email or WhatsApp message for access, correction, restriction or deletion. The user must send the message themselves. Requests may also be made directly to privacy email ayandaagustozwane@gmail.com or WhatsApp +268 7994 0955. This is manual intake only; it does not automatically create a database ticket or delete data. A parent/legal guardian may submit a request for a learner under 18. Verify identity and guardian authority proportionately; do not demand excessive documents.

## 2. Request categories

- Access / copy of personal data
- Correction / rectification
- Erasure / account closure
- Restriction or objection
- Withdrawal of optional consent
- Marketing opt-out
- Data portability
- Complaint or concern

Log request ID, date, requester role, learner/account identifier, request category, verification outcome, due date, status, actions, response date and reason for any refusal/extension. Restrict access to this log.

## 3. Response targets and legal timing discrepancy

The official Eswatini Data Protection Authority (EDPA) rights webpage states that access and erasure requests should be answered within 30 days and rectification requests within one calendar month. However, section 20(5) of the Data Protection Act, 2022 states that the data controller must notify the data subject of the outcome of a request under section 20(1) within 14 days. Section 20(1) covers correction and deletion challenges. These official statements are not fully aligned.

**Conservative operating rule pending written legal/regulator clarification:** acknowledge requests promptly; for correction/deletion requests under section 20, notify the requester of the outcome within 14 days; for access requests, use 30 days as stated in EDPA public guidance. Do not assume that an acknowledgement alone satisfies the outcome-notification duty. Confirm calculation rules, exceptions and any prescribed regulations with Eswatini counsel or ESCCOM/EDPA before publication.

Sources:
- Data Protection Act, 2022, sections 19 and 20(5): https://gov.sz/images/ICT/DATA-PROTECTION-ACT.pdf
- EDPA Data Protection Rights guidance: https://www.edpa.org.sz/RegulatoryFrameworks.html

## 4. Deletion sequence

1. Verify requester and, for a minor, guardian authority.
2. Confirm scope: account closure, selected data deletion or full erasure.
3. Check legal retention obligations, payment/accounting records, safeguarding, security investigations and legal holds.
4. Disable sign-in and revoke sessions/tokens where required.
5. Delete or de-identify account profile and linked personal records across Supabase tables.
6. Delete private Storage objects, uploaded notes, photos, attachments and generated personal files.
7. Remove or expire personal data in Edge Function logs, scheduled jobs, notifications and integration queues where controllable.
8. Clear app-local IndexedDB/Dexie records and cached personal content on the user's device at next authenticated session; provide instructions for offline devices that do not reconnect.
9. Propagate deletion to subprocessors where contractually and technically possible.
10. Record completion, exceptions, retention basis and date; notify requester.
11. Allow protected backups to expire under the documented backup cycle; prevent restore from reintroducing deleted records (deletion ledger/tombstone or equivalent).

## 5. Proposed retention schedule — owner/legal approval required

| Data category | Proposed target |
|---|---|
| Active learner profile and learning records | While account remains active and needed for service |
| Deleted account personal data | Remove/de-identify from live systems within 30 days of verified approval, subject to lawful hold |
| Guardian consent evidence | [Set period after learner turns 18 / account closes; confirm legal need] |
| Payment and transaction evidence | [Confirm statutory accounting period] |
| Security logs | 90 days unless incident/legal hold |
| Support/privacy request logs | 24 months after closure or longer if needed to demonstrate compliance |
| Backups | Rolling 30–90 days, with restore suppression for deleted accounts |
| AI provider prompt/file retention | Verify provider configuration and contractual retention; minimize submitted context |

These are targets, not confirmed live retention settings. Do not publish them as actual until implementation is checked.

## 6. Do not delete blindly

Preserve only records required by law, payment disputes, safeguarding, security incident investigation or legal claims. Restrict access and document the exact basis and expiry. Do not retain an entire learner profile merely because one financial record must be kept.

## 7. Engineering acceptance tests

- Requester cannot see another learner's requests.
- Student cannot approve their own under-18 guardian request.
- Monitor access is owner/admin-only and MFA-gated.
- Duplicate requests are idempotent and status transitions are audited.
- RLS blocks anonymous access and cross-account reads/writes.
- Deletion covers relational rows, storage objects, local IndexedDB and third-party processors.
- Backup restoration cannot silently resurrect deleted records.
- User receives completion notice and clear explanation of lawful exceptions.
