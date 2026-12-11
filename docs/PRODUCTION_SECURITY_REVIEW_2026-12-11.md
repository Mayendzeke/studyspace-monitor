# Production Security Advisor Review — 11 December 2026

**Status:** Internal technical working note. This is not a penetration test, security certification, legal opinion, or statement that the project is free of vulnerabilities.

**Environment reviewed:** Supabase production project `tibcoottzstnqkfpwabk`.

## Executive summary

A read-only review of the current Supabase Security Advisor findings and PostgreSQL catalog was performed on 11 December 2026. No production schema, data, grants, policies, authentication settings, or application code were changed during this review.

The current Security Advisor security check completed and reported these warning groups:

- 77 public-schema `SECURITY DEFINER` functions executable by the `authenticated` role.
- One extension-in-public warning for `pg_net`.
- Leaked-password protection disabled.
- Too few MFA methods enabled.

These findings require deliberate remediation. They do not, by themselves, establish that an account or data has been compromised.

## Catalog verification

### SECURITY DEFINER functions

The PostgreSQL catalog query found 114 `SECURITY DEFINER` functions in the public schema; 77 have an explicit EXECUTE grant to `authenticated`. The finding therefore reflects a real grant footprint, not just a stale UI label.

A sample of sensitive functions was inspected, including the book answer-key access/admin functions, game-question approval, educator-reviewer verification, XP adjustment, Monitor role assignment/revocation, storage quota changes, and Monitor AI health summaries. The inspected definitions contained function-level authorization checks, including administrator/MFA checks or Founder/permission checks where relevant. The public game catalog function delegates its access check to the active-learner helper.

This sample is not a complete line-by-line audit of all 77 functions. Do not bulk revoke EXECUTE or convert all functions to SECURITY INVOKER: that could break intended learner RPCs, Monitor workflows, triggers, or service operations. Equally, do not treat the presence of a guard in a sample as proof that every function is safe.

**Required follow-up:**
1. Inventory all 77 functions and identify their intended caller (learner, guardian, Monitor administrator, service role, trigger/internal).
2. Verify every function's identity/role/ownership checks, MFA requirement for privileged actions, tenant/learner scoping, argument validation, and data returned.
3. Revoke authenticated EXECUTE only from functions not intended for direct client invocation; retain required grants for intended RPCs.
4. Consider moving internal-only functions to a non-exposed schema and review default privileges.
5. Add regression tests for both permitted and denied callers before applying grant changes.

### Tables with RLS enabled but no policies

A follow-up catalog query across the `public` and `private` application schemas identified 15 tables with RLS enabled and no policies: 11 in `public` and four in `private`. The original 11-table list below is the public-schema subset:

- `guardian_verification_invites`
- `guardian_verifications`
- `learner_storage_reservations`
- `pin_redemption_attempts`
- `student_access_pins`
- `student_auth_attempts`
- `student_badge_definitions`
- `studyspace_game_catalog`
- `studyspace_game_sessions`
- `studyspace_game_xp_raw_events`
- `studyspace_game_xp_settlements`

A second catalog query found no explicit `anon`, `authenticated`, or `PUBLIC` table grants for these 11 tables; grants shown were limited to the database owner and, where present, `service_role`. With RLS enabled and no policies, ordinary client roles are denied by default. This is not a reason to add broad policies. Confirm that each table is intentionally service-only/internal; only add narrowly scoped policies if a verified client use case requires them. The `studyspace_game_catalog` and `studyspace_game_sessions` tables showed owner-only explicit grants in the catalog result.

Four additional tables in the `private` schema were identified:

- `studyspace_book_question_answer_keys`
- `studyspace_game_answer_keys`
- `studyspace_game_bank_retirement_state`
- `studyspace_gamification_rate_limits`

A privilege check found no `anon` schema USAGE on `private`, no `anon` or `authenticated` SELECT/INSERT table privilege on any of these 15 tables, and no service-role SELECT privilege on the four private tables. `authenticated` does have `USAGE` on the `private` schema, but that alone does not grant table access. For the 11 public tables, `anon` and `authenticated` have no SELECT/INSERT privileges; `service_role` has table privileges on nine, while the game catalog and game sessions showed owner-only explicit grants. The four private tables showed owner-only explicit table grants.

These catalog facts are reassuring for direct table access but do not prove that all API exposure, views, RPCs, triggers, or SECURITY DEFINER functions are safe. Continue reviewing privileged functions that access these tables and test the answer-key RPC boundary with learner and administrator sessions.

The Advisor's affected count and the direct catalog query now reconcile to 15 tables across both schemas. Reconcile any additional affected views or non-table objects separately before declaring the broader Advisor finding closed.

### PostgREST schema exposure and private-schema RPCs

A read-only database check on 11 December queried `current_setting('pgrst.db_schemas', true)`; it returned `NULL`. This SQL-session result does **not** reveal the effective Supabase API exposed-schemas setting, so the exposure status of `private` remains unverified. The Supabase project metadata tool returned project identity, region and health only; it did not expose the API configuration. Confirm the exposed schemas in the Supabase Dashboard's API settings before treating `private` as unreachable through PostgREST.

The live catalog shows:
- `anon` has no `USAGE` on schema `private`.
- `authenticated` does have `USAGE` on schema `private`.
- Three private trigger-returning functions have EXECUTE available to `anon` and `authenticated`: `award_studyspace_profile_xp()`, `award_studyspace_session_xp()`, `guard_studyspace_book_length()`, and `require_book_question_answer_key_before_publish()`. All four return PostgreSQL `trigger`, so they are trigger handlers, not ordinary callable RPCs.
- The only ordinary private-schema function with authenticated EXECUTE in this catalog result is `studyspace_peer_chat_eligible(uuid)`; it returns a boolean. Its intended client exposure and access checks should be confirmed.
- Other private functions inspected in this query had no EXECUTE for `anon` or `authenticated`.

This narrows the exposure question but does not close it: a schema must be exposed by PostgREST as well as accessible to the role for an API call to succeed. Do not change grants based solely on this catalog output. Confirm the Dashboard setting and test an unauthenticated and authenticated request against the API boundary in a controlled test account before changing any privileges.

### pg_net extension

The extension catalog confirms `pg_net` is installed in the `public` schema. Review the Supabase-supported relocation procedure and dependencies before moving it. Do not move or drop the extension as an untested production change.

## Authentication configuration

The current Advisor reports:

- Leaked-password protection is disabled.
- Too few MFA methods are enabled.

Recommended action: review available Supabase Auth settings and enable leaked-password protection and an additional MFA method only after confirming supported methods, account recovery implications, and successful Founder sign-in. Re-test login, recovery, MFA enrollment, and privileged Monitor access. Do not weaken the existing AAL2 requirements.

## Prioritized remediation plan

| Priority | Work | Release condition |
|---|---|---|
| P0 | Complete review of all 77 authenticated-executable SECURITY DEFINER functions | Every function has documented caller, guard, scope and grant decision; negative tests pass |
| P0 | Verify service-only tables and all effective grants/RLS behavior | No unintended client access; intended server workflows pass |
| P0 | Confirm exposed API schemas, especially `private` | Dashboard setting recorded; controlled API tests confirm expected denial/allow behavior |
| P1 | Enable leaked-password protection | Founder and test-account sign-in/recovery pass |
| P1 | Expand MFA options safely | Founder can enroll/recover and privileged AAL2 flows still pass |
| P2 | Relocate `pg_net` if supported and dependency-safe | Extension functions, scheduled jobs and dependent Edge workflows pass |
| P2 | Reconcile remaining Advisor findings, including views and non-public objects | Fresh Advisor run has documented outcomes |

## Validation still required

- Run role-specific negative and positive tests for all affected RPCs, including a normal learner, guardian, non-Founder staff member, Founder at AAL1 and Founder at AAL2.
- Verify the private answer-key tables remain inaccessible to learners and answer-key RPCs reject non-admins.
- Verify public game catalog access is limited to active learners.
- Confirm `private` is not in the exposed PostgREST schema list unless a documented need is established.
- Test `studyspace_peer_chat_eligible(uuid)` through its intended call path and confirm whether it should be exposed at all.
- Run the Student and Monitor end-to-end regression suites after any grant or function change.
- Re-run Supabase Security Advisor after each controlled remediation.
- Review Supabase Auth configuration in the dashboard; this read-only catalog review did not change it.
- Review the database's full object inventory, including views, materialized views, storage policies, triggers, scheduled jobs and service-role access.

## Change log

- 2026-12-11: Read-only production catalog and Security Advisor review. No production changes made.
- 2026-12-11: Added PostgREST configuration limitation and private-schema function/trigger EXECUTE inventory. No production changes made.


## Follow-up: current Security Advisor issue snapshot and API exposure evidence (11 December 2026)

The current Supabase Issues API was queried again with security severity `info` (therefore including warning and informational findings). It returned a completed security check with these groups:

| Issue | Severity | Current affected count |
|---|---|---:|
| Authenticated users can execute public SECURITY DEFINER functions | Warning | 77 |
| RLS enabled with no policies | Info | 15 |
| Extension installed in public schema (`pg_net`) | Warning | 1 |
| Leaked-password protection disabled | Warning | 1 |
| Insufficient MFA options | Warning | 1 |

This is the current issue snapshot, not a count of vulnerabilities or incidents. The 15-table result includes 11 public and four private tables, and must be interpreted with the separate catalog grant review already recorded above.

The Supabase documentation search confirmed the Data API exposure model: a schema must be included in the exposed-schema configuration, and role grants determine which objects can be reached; table RLS then scopes row access. Function EXECUTE grants are separate from table RLS. Official guidance: https://supabase.com/docs/guides/api/securing-your-api

**Exposure status remains unverified.** The available Supabase project metadata and SQL session do not expose the effective hosted project's API schema list. A SQL `current_setting('pgrst.db_schemas', true)` value of NULL is not evidence that `private` is or is not exposed. The hosted Dashboard setting must be checked directly:

1. Open Supabase Dashboard → project `studyspace-core`.
2. Open **Settings → API** (the Dashboard may label this **Data API** depending on its current layout).
3. Inspect **Exposed schemas** / **Schemas exposed in the Data API**.
4. Record the exact list and confirm whether `private` appears. Do not change the list during this inspection.
5. If `private` is exposed, perform controlled authenticated and unauthenticated API denial tests before deciding on any schema/grant change. If it is not exposed, record that as a compensating boundary, while still retaining least-privilege grants.

No production configuration, schema exposure, grants, MFA settings or learner data were changed in this follow-up.


## Fresh production security snapshot — 11 December 2026

A new read-only Supabase check was performed after the guardian-consent v27 deployment.

- Project `studyspace-core` reports `ACTIVE_HEALTHY`; database engine is PostgreSQL 17.11; region remains `eu-west-1`.
- The current Security Issues check reports `complete`.
- At warning severity, the current grouped findings are:
  - 77 authenticated-executable public `SECURITY DEFINER` functions;
  - one `pg_net` extension in `public`;
  - leaked-password protection disabled;
  - insufficient MFA options.
- The 15 RLS-enabled/no-policy tables are informational and were not included in this warning-severity query. The separate direct ACL review remains the evidence for their lack of direct anon/authenticated table privileges.
- Live Edge Function inventory contains 26 active functions. Seven have `verify_jwt=false`: `process-homework-fallbacks`, `mia-assistant`, `generate-homework`, `complete-google-student-registration`, `enrol-learner`, `student-sign-in`, and `guardian-consent`. These are not automatically vulnerabilities: each requires its documented handler-level identity, eligibility, password, invite-token or cron-token gate and runtime tests. The remaining listed functions have `verify_jwt=true`.
- `guardian-consent` is confirmed at ACTIVE version 27, with the v2 guardian-consent RPC invocation verified separately.

**Interpretation:** this is a point-in-time dashboard/API snapshot. It does not demonstrate a breach, does not certify all 26 Edge Functions, and does not replace role-specific tests. Do not revoke EXECUTE from the 77 SECURITY DEFINER functions in bulk: several are intended application RPCs with internal authorization gates. Continue function-by-function review and controlled regression testing.

No production configuration, schema, grant, function, MFA setting, or learner data was changed during this snapshot.
