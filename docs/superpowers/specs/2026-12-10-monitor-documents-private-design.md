# Monitor Documents — Private Storage and Founder Access

**Date:** 10 December 2026
**Status:** Approved for implementation by the owner in chat.

## Intent
Rebuild the Monitor Documents feature from current `main` without importing the stale PR #72 branch. Give the Founder a useful library of launch, legal, privacy, accessibility and operational working documents while keeping their contents genuinely private.

## Findings that shape the design
- The current Monitor repository is public (`private=false`). PR #72's README incorrectly calls it private, and its draft documents are therefore accessible from public GitHub branch/PR URLs.
- Current Monitor `main` has materially newer features and authorization logic than the old branch. Preserve it and add only the Documents feature.
- The app already blocks the workspace until Supabase sign-in, active Monitor role, MFA/AAL2 and Founder resolution have completed. Navigation and page rendering can use the existing `isFounder` gate.
- The production database has `public.main_is_founder()`, which returns true only for an active admin with an unexpired `founder_ceo` role. Add the JWT `aal2` requirement at the document-table RLS boundary as defense in depth.

## Goals
1. Add a Founder-only Documents navigation group and responsive Monitor page.
2. Store document bodies in a private Supabase table, not in this public GitHub repository or the public frontend bundle.
3. Enforce read-only document access through RLS: authenticated Founder role, AAL2, no anonymous access, and no browser-side writes.
4. Display a clear per-document status: Draft, Unverified, or Blank template. Keep legal drafts visibly labelled as drafts in the page and downloaded files.
5. Provide search, category filtering, preview and download without adding dependencies.
6. Preserve current Monitor navigation, styles, auth, MFA, RBAC, Reading Library, AI, operations and deployment behavior.

## Non-goals
- Do not publish or replace the public website's operative policies.
- Do not change Student Terms acceptance version or guardian-consent flows.
- Do not implement automatic privacy-request processing or deletion.
- Do not claim legal compliance, WCAG conformance or provider verification.
- Do not store completed privacy-request records, student records, secrets or payment credentials in the library.

## Approaches considered
1. **Keep Markdown files in GitHub and link them from Monitor.** Rejected: the repository is public, so the documents would not be owner-only even if the navigation is hidden.
2. **Private Supabase Storage bucket.** Secure in principle, but the current connected toolset has no upload operation for this workflow; adds bucket/object-policy and upload lifecycle complexity.
3. **Private Supabase database table with RLS, and document content seeded directly into the production database.** Selected: it uses the existing Supabase project, supports founder-only reads, keeps document bodies out of the public repository, and avoids new packages or paid services.

## Architecture
- Add `public.studyspace_monitor_documents` with metadata and Markdown/CSV body fields.
- Enable and force RLS. Revoke all access from `PUBLIC` and `anon`; grant SELECT only to `authenticated`. The sole SELECT policy requires `auth.jwt()->>'aal' = 'aal2'` and `public.main_is_founder()`. No INSERT/UPDATE/DELETE policies or grants are created for browser roles.
- Seed the 12 working documents directly into the production database after the table migration is applied. Document bodies must not be committed to this public repository.
- Add `src/components/MonitorDocumentsPage.tsx`, which fetches the rows from Supabase, provides search/category filtering, preview and Blob-based download.
- Add the Documents page type, Founder-only navigation group and Founder-only render branch to current `src/App.tsx`. Keep the global auth and MFA gates unchanged.
- Add focused styles to `src/styles.css`; use existing Monitor theme tokens and responsive conventions.
- Add static regression tests for RLS, no public GitHub/raw-document links, Founder navigation/render gates and explicit draft status.

## Document handling
- Legal/customer-facing working drafts (Privacy, Terms, Refund/Cancellation, Cookie/Local Storage, Business/Legal Information) carry a visible **DRAFT — LEGAL REVIEW REQUIRED** banner in the UI and downloaded Markdown.
- Operational registers and checklists carry **UNVERIFIED — OWNER EVIDENCE REQUIRED**.
- The privacy-request CSV remains a blank template; the UI warns not to store completed requests or learner information in GitHub.
- Public website policy links are omitted until the corresponding notices have been verified and approved for publication.

## Security and release constraints
- Do not weaken existing auth, MFA or Monitor role policies.
- No anonymous/public reads and no client-side writes.
- Do not place document bodies, private legal working copies or customer records in this public GitHub repository.
- Run the full Node regression suite, Monitor typecheck/production build, GitHub security workflow/checks and Supabase security advisors. Record existing unrelated advisor findings separately from new feature findings.
- Keep the Documents page and all working documents marked draft/unverified until owner confirmations and local Eswatini legal review are complete.
