# Monitor Documents Private Library Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the Monitor Documents library from current `main`, with Founder/AAL2-only access and private Supabase-backed document contents.

**Architecture:** A private-read-only Supabase table stores document metadata and bodies; RLS checks authenticated Founder identity and AAL2. A new React page loads the private rows and supports filtering, preview and downloads. Current Monitor app auth and navigation are preserved.

**Tech Stack:** React 19, TypeScript 5.8, Supabase JS 2.57, PostgreSQL RLS, Vite 8, Node built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-10-monitor-documents-private-design.md`

## Global Constraints
- Build only from current `main`; do not merge or cherry-pick stale PR #72.
- The GitHub repository is public; document bodies must not be committed to it.
- The database SELECT policy requires both `auth.jwt()->>'aal' = 'aal2'` and `public.main_is_founder()`.
- Browser roles receive SELECT only; no public/anonymous access or client writes.
- No paid APIs or new npm dependencies.
- Legal drafts remain visibly labelled draft; operational registers remain unverified.
- Preserve current Founder/admin/MFA gates, RBAC, existing app pages, brand tokens and deployment behavior.

## Review Focus
1. Staff or expired Founder roles must not see the Documents navigation or page; RLS must also deny them.
2. Authenticated users below AAL2 must not read document bodies.
3. Anonymous requests must have no table privileges and no RLS policy.
4. Empty, failed and delayed data loads must not appear as an empty successful library.
5. Downloads must preserve UTF-8 Markdown/CSV content and filenames; draft status must remain visible in Markdown downloads.

---

### Task 1: Private document table and RLS

**Files:**
- Create: `supabase/migrations/20261210200000_studyspace_monitor_documents_private.sql`
- Create: `scripts/monitor-documents-security.test.mjs`
- Modify: `supabase/migrations/applied-versions.json`

**Interfaces:**
- Produces table `public.studyspace_monitor_documents` with `id`, `title`, `description`, `category`, `version_label`, `file_name`, `mime_type`, `status`, `body`, `sort_order`, `created_at`, `updated_at`.
- Read authorization: AAL2 plus `public.main_is_founder()`.

- [ ] **Step 1: Write the failing RLS source test** asserting RLS is enabled/forced, no anon/public grants, authenticated SELECT only, AAL2 + Founder policy, and no write policy.
- [ ] **Step 2: Run the regression test through GitHub Actions** and verify it fails because the migration is not yet present.
- [ ] **Step 3: Add the migration** with the table, constraints, indexes, RLS and least-privilege grants.
- [ ] **Step 4: Apply the migration to the existing Supabase production project** after reviewing the exact SQL; capture the remote migration version.
- [ ] **Step 5: Reconcile the migration ledger** with the source version and actual remote version.
- [ ] **Step 6: Verify the policy catalog and role behavior** with SQL: anon denied, authenticated non-Founder denied, AAL1 denied, and policy definition contains Founder + AAL2 checks.

### Task 2: Private document page and Founder navigation

**Files:**
- Create: `src/components/MonitorDocumentsPage.tsx`
- Modify: `src/App.tsx`
- Modify: `src/styles.css`
- Test: `scripts/monitor-documents-security.test.mjs`

**Interfaces:**
- Page reads `studyspace_monitor_documents` through the existing `src/lib/supabase` client.
- Page supports search, category filter, preview and download.
- Status labels are explicit: `Draft — legal review required`, `Unverified — owner evidence required`, or `Blank template`.

- [ ] **Step 1: Extend the source test** to require Founder-only navigation and render gates, private Supabase reads, no GitHub raw links, status labels, and preview/download behavior.
- [ ] **Step 2: Run the focused regression test** and verify it fails before the component and App wiring exist.
- [ ] **Step 3: Implement the page** with loading, error, empty and retry states; search/category filtering; preview and UTF-8 Blob download.
- [ ] **Step 4: Wire Documents into current App.tsx**: Page union, FileText nav item, OWNER group, Founder-only navigation and render branch. Do not alter global auth/MFA gates.
- [ ] **Step 5: Add responsive light/dark styles** using existing tokens only.
- [ ] **Step 6: Run focused regression and TypeScript build checks**.

### Task 3: Private document seeding and content controls

**Files:**
- Database rows: `public.studyspace_monitor_documents` (production only; no document bodies committed to Git).
- Modify: `scripts/monitor-documents-security.test.mjs` if content-status assertions need coverage.

- [ ] **Step 1: Retrieve the 12 existing working documents from the stale PR branch**; exclude its inaccurate README and replace it with an accurate private-library guide.
- [ ] **Step 2: Add the standard draft/unverified banner** to each Markdown working copy; preserve the blank CSV template's column header and mark its status in metadata.
- [ ] **Step 3: Seed the documents directly into the private production table** using an idempotent upsert; never place their bodies in SQL migration files or GitHub commits.
- [ ] **Step 4: Verify metadata count, file names, status labels and content hashes/lengths** from the privileged database connection.
- [ ] **Step 5: Verify anon and non-Founder access remains denied** after seeding.

### Task 4: Full validation and integration

**Files:**
- Review all changed files on the feature branch.
- Modify only tests or code necessary to resolve verified findings.

- [ ] **Step 1: Run the complete `npm test` suite** via GitHub Actions and record the pass count.
- [ ] **Step 2: Run `npm run typecheck` and `npm run build`**; confirm the production bundle succeeds.
- [ ] **Step 3: Run the repository security workflow/checks** and compare Supabase security advisors against the pre-change baseline; feature must add no new finding.
- [ ] **Step 4: Inspect PR diff** to confirm no private document body, secrets, student data or stale PR content entered the public repo.
- [ ] **Step 5: Merge only after required checks pass**, then verify post-merge deployment and production Documents table access.
- [ ] **Step 6: Close the stale PR #72 and retire its branch** after the new private-backed implementation is verified; note that GitHub may retain the closed PR diff.
