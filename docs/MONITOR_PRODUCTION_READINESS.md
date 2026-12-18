# Study Space Monitor — production readiness and remaining work

Last verified against the main branch: 18 December 2026.

## Release evidence

- Latest main-branch source checkpoint: `45b6b841466129d0ca00cd0f1ec408d51e1d7638` (18 December 2026), including the aligned Reading Library generation and bulk-import standard.
- Latest Monitor validation: [run #50296498932](https://github.com/Mayendzeke/studyspace-monitor/actions/runs/50296498932) — passed, including frontend type-check/build/tests and Google Drive Edge Function type-check.
- Latest Monitor deployment: [run #50296498960](https://github.com/Mayendzeke/studyspace-monitor/actions/runs/50296498960) — passed.
- The verified Drive download control fix is included in main commit `45b4d092536c6fe42880526850a07bb5f94fa5bf`; its Monitor validation and production deployment both passed.
- MIΛ Edge Function `mia-monitor-assistant` was deployed as version 79 with Gemini Free Tier-only manuscript generation targeting 3,000–5,000 words per chapter. The existing production database guard was independently checked and enforces 10 chapters, 3,000 words per chapter and 30,000 words overall; no new database migration was required.
- The encrypted recovery integration remains deployed. The scheduled encrypted backup workflow also completed successfully on 18 December (run [#50259034909](https://github.com/Mayendzeke/studyspace-monitor/actions/runs/50259034909)); a successful backup job is not proof that an isolated restore drill passed.
- A read-only production Storage inventory on 18 December found 16 objects (34.72 MiB) in `studyspace-resources` and 2 objects (1.54 MiB) in `studyspace-avatars`; every object is under a UUID-shaped learner-scoped path. No shared non-personal resource objects were identified. These files must remain in Supabase Storage and must not be copied to the shared Drive vault. The current eligible migration set is therefore empty.
- The isolated encrypted-backup restore drill remains outstanding. Earlier release evidence below is retained as historical context.


- Main branch commit: `2b409107e9342debae82ac6ab37f61fa9a1628d5`.
- GitHub Actions run: [Deploy Studyspace Monitor #1863](https://github.com/Mayendzeke/studyspace-monitor/actions/runs/47508615285).
- The build and deploy jobs completed successfully.
- The workflow passed the complete Node regression suite, Deno type-checks for production Edge Functions, production dependency audit, Supabase configuration validation, unauthenticated/invalid-token security probes, frontend build, PWA/MIΛ handoff verification, and GitHub Pages deployment.
- The session-persistence fix is included in this deployed commit. Supabase browser auth keeps `persistSession` and `autoRefreshToken` enabled. Temporary profile/permission check failures no longer call `signOut()`; protected access remains blocked if authorization cannot be confirmed or is revoked.
- The migration ledger in the repository records enterprise operations migrations through `20261205002500` as applied, with no pending versions in that ledger. This is repository evidence, not a fresh independent query of the production database.

## Supabase advisor review — 18 December 2026

- Security and performance checks completed with **no critical findings**.
- Warning-level security findings: 78 authenticated-callable `SECURITY DEFINER` RPCs, one `pg_net` extension in the `public` schema, leaked-password protection disabled, and insufficient MFA methods configured.
- Informational RLS findings include 22 RLS-enabled tables with no policies; private answer-key/rate-limit tables are intentionally service-only, but each finding must remain classified by intended access.
- Performance warnings include 35 tables with multiple permissive policies and three RLS policies that can wrap auth calls in scalar subqueries. Informational findings include 42 unindexed foreign keys and 56 currently unused indexes.
- No blanket permission revokes, policy deletions, extension moves or Auth setting changes were made. Many RPCs are intentionally exposed and contain their own authorization checks; bulk changes could break learner access, payments, scoring or administration.
- Remaining security work: review the 78 RPCs individually, enable leaked-password protection if supported by the current Auth plan, assess a second MFA method without introducing paid SMS costs, and schedule the safe extension/policy/index improvements after regression tests.

## Implemented foundations in the application

- Founder-led command centre, official Study Space identity, splash/logo handoff, responsive neumorphic/3D layout, light/dark themes, sticky top bar and collapsible navigation.
- Existing learner and academic workspaces remain connected to the shared Study Space backend.
- MFA/AAL2-gated Founder access, the Founder role, 15 registered role families, permission registry, module-level permission checks, RLS-backed operational records and staff provisioning workflow.
- Enterprise module workspaces: SOC, application/server telemetry, infrastructure, AI Health, BI, Finance, HR, deployment management, backup/disaster recovery, integrations, enterprise operations, support, school success, content operations, marketing/growth and sales/commercial.
- Real data panels are backed by the existing audit, telemetry, AI usage/provider event, BI aggregate, Finance and HR data sources. The interface labels unavailable external sources instead of showing invented healthy values.
- Integration service supports encrypted Vault storage and live checks for Supabase Management API, GitHub Actions and the Google Drive vault; it also supports Founder-controlled deployment/rollback dispatch and encrypted backup setup/dispatch.

## Remaining production tasks — require Founder-side credentials or real-world verification

These are not safe to fabricate or silently bypass. Configure them through the Monitor Integrations workspace; never paste secrets into chat, source files or browser-visible settings.

1. **Supabase platform telemetry and logs**
   - Add a scoped Supabase Management API token with the required analytics/metrics/log and backup-read scopes.
   - Run the live checks and verify returned metrics/log categories. Host CPU, memory, network and storage capacity remain unavailable until the provider returns them.

2. **GitHub deployment controls**
   - Add a fine-grained token scoped to the Study Space Monitor repository with Actions read/write and the required repository Secrets read/write access for backup setup.
   - Verify a harmless workflow dispatch first. Verify rollback only against a known successful main-branch commit.

3. **Encrypted backup and disaster recovery**
   - Configure the database connection URI, Storage service key and age public recipient using the secure Integrations setup.
   - Keep the age private identity offline and protected; it is required to decrypt recovery archives.
   - Run the backup workflow and verify the encrypted database archive, Storage archive, checksums, manifest and retention.
   - Perform a controlled restore drill in an isolated/non-production target and record the result. A successful backup job alone does not prove restore readiness.

4. **Google Drive storage migration**
   - Verify the live Drive connection, configured folder register, sample-file integrity and download through Monitor before migrating content.
   - Inventory eligible non-personal learning resources and approved media in Supabase Storage. Exclude private learner uploads and sensitive identity/assessment data.
   - Migrate in small batches using copy → verify size/MIME/checksum → switch metadata → observe. Keep each Supabase original during a rollback window; never bulk-delete source objects as part of migration.
   - Record per-file success/failure and ensure learner-facing links continue to resolve before moving to the next batch.

5. **AI provider operations**
   - Run the live provider test from AI Health Center and verify actual provider/model, success/failure, latency and fallback telemetry.
   - Confirm existing free-tier/provider policy remains in effect. Do not add paid APIs or expose provider branding in the student interface.

6. **Department access acceptance**
   - Use designated test staff accounts to test each of the 15 role families.
   - Verify positive access and negative tests for direct RPC/table/Storage/Edge Function calls, cross-department reads, privileged actions, staff deactivation and role revocation.
   - Keep staff activation restricted until these tests pass. Founder remains the only all-access account.

7. **Academic and commercial end-to-end acceptance**
   - Test learner enrolment, Student ID sync, guardian approval (both routes), exact 7-day/168-hour trial, paid-plan/manual MTN MoMo verification, access PIN lifecycle, material approval, assessment release/marking, classroom/live lessons, timetable, MIΛ, messages and subscriptions using controlled test accounts.
   - Preserve all existing learner records. Do not run destructive tests against real learners.

8. **Visual acceptance**
   - Perform final visual inspection at desktop, tablet and mobile widths in both light and dark themes, including the splash, sidebar, dialogs, long tables, empty/error/loading states and every enterprise module.
   - Keep the established Monitor neumorphic/3D treatment, Study Space graduation-cap logo, purple/mint brand language, typography, spacing, keyboard focus and reduced-motion support. Do not replace it with the Student app's glass treatment.

## Explicit integration boundaries

- MTN MoMo payment verification remains manual. Do not invent an automated MoMo feed or payment confirmation.
- Bank/accounting/payroll systems are not connected unless a real provider and credentials are configured.
- Redis, Docker, ChromaDB and Ollama are not assumed to exist; do not display them as connected without an authenticated probe.
- A scheduled backup, a deployment request, a stored operational note or a UI badge is not evidence that the underlying operation succeeded.
- Never expose service-role keys, database credentials, provider secrets, learner data, prompts or answer keys in the client.

## Release decision

**Frontend build/deployment: passed. Source-level regression/security checks: passed. Production integration and full role/learner end-to-end acceptance: not yet fully verified.**

Do not describe the Monitor as fully enterprise-production-ready until the credential-dependent checks, restore drill, department isolation tests and real-account academic acceptance above are completed.
