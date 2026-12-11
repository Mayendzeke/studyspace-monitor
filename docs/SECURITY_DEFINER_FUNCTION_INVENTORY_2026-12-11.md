# SECURITY DEFINER Function Inventory — 11 December 2026

**Status:** Internal static-review record. Not a penetration test or security certification.

**Scope:** Live Supabase project `tibcoottzstnqkfpwabk`, public-schema functions currently executable by `authenticated`. Catalog-only inspection; no database objects, grants, policies, records or Auth settings changed.

## Verified catalog counts

| Check | Result |
|---|---:|
| Public-schema SECURITY DEFINER functions | 114 |
| Executable by authenticated | 77 |
| Executable by anon | 0 |
| Executable by PUBLIC | 0 |
| Authenticated-executable functions with a function-level fixed `search_path` | 77 |
| Authenticated-executable functions without a function-level `search_path` setting | 0 |
| Bodies with a direct `auth.uid()` reference | 66 |
| Bodies without a direct `auth.uid()` reference | 11 |

A missing direct `auth.uid()` reference is not automatically a defect: several functions delegate authentication/authorization to a helper. All 11 such functions were inspected sufficiently to identify the intended helper gate, as listed below.

## The 11 helper-gated functions without a direct auth.uid() reference

| Function | Observed access gate |
|---|---|
| `get_studyspace_book_question_answer_keys` | `is_studyspace_admin()`; helper requires active admin and AAL2 |
| `get_studyspace_game_catalog` | `is_active_studyspace_learner()` |
| `get_studyspace_monitor_gamification_overview` | `is_studyspace_admin()`; helper requires active admin and AAL2 |
| `monitor_ai_health_summary` | `main_has_permission('ai.view')`; helper requires AAL2 and active permitted account |
| `monitor_ai_provider_summary` | `main_has_permission('ai.view')` |
| `monitor_bi_summary` | `main_has_permission('analytics.view')` |
| `monitor_finance_subscription_summary` | `main_has_permission('finance.view')` |
| `monitor_hr_profile_is_staff` | `main_has_permission('hr.manage')` |
| `monitor_hr_staff_directory` | `main_has_permission('hr.view')` |
| `monitor_infrastructure_summary` | `main_has_permission('infrastructure.view')` |
| `run_studyspace_annual_school_awards` | `is_studyspace_admin()`; helper requires active admin and AAL2 |

The `main_has_permission` helper explicitly checks authenticated identity, JWT AAL2, active account status, permitted admin/staff profile, and an unexpired role-permission mapping. `is_studyspace_admin()` explicitly checks AAL2 plus an active admin profile. These helpers reduce the need for repeated inline checks, but their definitions and call sites remain part of the security boundary.

## Function names in the authenticated EXECUTE inventory

The 77 functions were grouped by their apparent application purpose. Grouping is an index only, not a declaration that every function has passed a full semantic review.

### Identity, terms, enrolment and profile
- `accept_studyspace_terms`
- `redeem_studyspace_pin`
- `mark_studyspace_trial_reminder_shown`
- `dismiss_studyspace_learner_profile_setup`
- `set_studyspace_learner_sex`
- `update_studyspace_learner_avatar`
- `update_studyspace_learner_profile` (two overloads)
- `get_student_assessment_progress`

### Storage
- `can_upload_studyspace_personal_object`
- `reserve_studyspace_personal_storage`
- `complete_studyspace_personal_storage_upload`
- `release_studyspace_personal_storage_reservation`
- `get_studyspace_storage_status`
- `set_studyspace_learner_storage_quota`

### Learning, reading and content governance
- `get_studyspace_book_question_answer_keys`
- `get_studyspace_book_questions_admin`
- `save_studyspace_book_question_answer_key`
- `submit_studyspace_book_answer`
- `approve_studyspace_game_question`
- `retire_studyspace_game_question`
- `save_studyspace_game_answer_key`
- `set_studyspace_game_question_review_outcome`
- `submit_studyspace_game_question_for_review`
- `verify_studyspace_educator_reviewer`

### Games, XP, badges and awards
- `adjust_studyspace_learner_xp`
- `get_studyspace_game_catalog`
- `get_studyspace_game_catalog_with_availability`
- `get_studyspace_gamification_summary`
- `get_studyspace_my_badges`
- `get_studyspace_monitor_gamification_overview`
- `guess_studyspace_game_letter`
- `claim_studyspace_daily_login_reward`
- `issue_studyspace_annual_award_code`
- `redeem_studyspace_annual_school_award`
- `run_studyspace_annual_school_awards`
- `start_studyspace_game`
- `submit_studyspace_game`
- `submit_studyspace_game_with_badges`

### Referrals and flashcards
- `claim_studyspace_referral_code`
- `get_or_create_studyspace_referral_code`
- `record_studyspace_flashcard_review`

### Groups, connections and messaging
- `can_message_studyspace_user`
- `can_view_studyspace_group`
- `create_studyspace_custom_group`
- `get_studyspace_friend_overview`
- `get_studyspace_friend_public_details`
- `get_studyspace_friend_suggestions`
- `get_studyspace_group_members`
- `get_studyspace_message_contacts`
- `get_studyspace_pending_friend_requests`
- `invite_studyspace_group_member`
- `is_studyspace_group_member`
- `request_studyspace_group_join`
- `respond_studyspace_group_invite`
- `respond_studyspace_group_join_request`
- `set_studyspace_group_visibility`
- `get_studyspace_leaderboard`
- `get_studyspace_leaderboard_visibility`
- `set_studyspace_leaderboard_visibility`
- `studyspace_group_peer_eligible`

### Monitor permissions and operational summaries
- `is_studyspace_admin`
- `main_assign_role`
- `main_has_active_monitor_role`
- `main_has_permission`
- `main_is_founder`
- `main_revoke_role`
- `monitor_ai_health_summary`
- `monitor_ai_provider_summary`
- `monitor_bi_summary`
- `monitor_capture_client_telemetry`
- `monitor_finance_subscription_summary`
- `monitor_hr_profile_is_staff`
- `monitor_hr_staff_directory`
- `monitor_infrastructure_summary`

### MIΛ reminders
- `claim_due_studyspace_mia_nudges`

## Focused definition review

The following definitions were read in detail during this pass:

- `main_has_permission`: AAL2 and active role/permission checks; used by Monitor operational summary functions.
- `is_studyspace_admin`: AAL2 plus active admin profile.
- `main_assign_role` and `main_revoke_role`: require `roles.manage` and Founder status; prohibit assigning/revoking Founder through the department-role workflow; restrict targets to staff.
- `get_studyspace_book_question_answer_keys` and `get_studyspace_book_questions_admin`: use MFA-gated administrator checks before returning private answer-key data.
- `save_studyspace_book_question_answer_key`: MFA-gated, validates payload sizes/types, and prevents changing keys for published questions.
- `approve_studyspace_game_question` and `verify_studyspace_educator_reviewer`: require active AAL2 admin; approval also checks verified educator review and a private answer key.
- `adjust_studyspace_learner_xp`: requires Study Space admin, bounds adjustments to -500..500, requires a reason, and writes an audit-like XP event.
- `set_studyspace_learner_storage_quota`: requires active AAL2 admin, restricts quota bounds, locks the learner profile, and prevents quota below used/reserved storage.
- `get_studyspace_storage_status`: learners can view their own storage; another learner's status requires AAL2 admin.
- `redeem_studyspace_pin`: authenticated adult pending learner only, rate-limits attempts, checks capacity, uses one-time unredeemed PIN and starts the 168-hour trial.
- `accept_studyspace_terms`: updates only the caller's active learner profile and validates terms version, acceptance role, name length and age threshold.
- `complete_studyspace_personal_storage_upload` and `release_studyspace_personal_storage_reservation`: scope operations to the caller's own user ID.
- `claim_studyspace_daily_login_reward`: requires active learner, locks own profile and uses a unique daily event key to prevent duplicate rewards.
- `issue_studyspace_annual_award_code`: requires active learner, locks own award and checks ownership/expiry/redemption.
- `redeem_studyspace_annual_school_award`: restricts learner redemption to own award; admin route uses the AAL2 admin helper.
- `monitor_capture_client_telemetry`: requires Monitor permission; validates event and route allowlists, caps duration and rate, and does not persist caller-supplied error detail.
- `monitor_finance_subscription_summary`, `monitor_bi_summary`, `monitor_ai_provider_summary`, `monitor_ai_health_summary`, `monitor_hr_staff_directory`, and `monitor_infrastructure_summary`: each checks the relevant Monitor permission through `main_has_permission`.

This focused review is not equivalent to exhaustive line-by-line validation of all 77 functions or live role testing.

## Privacy design item requiring confirmation

`get_studyspace_friend_public_details(uuid[])` accepts up to 24 learner IDs and returns institution type, avatar path, XP and award summary only when each learner's `student_leaderboard_preferences.is_visible` is true. The preference column defaults to `false`. The table's SELECT policy permits an active learner to read their own row or a row where `is_visible=true`.

The function does not itself require an accepted connection between the caller and each requested learner. This appears consistent with a learner-visible leaderboard/opt-in profile design, but the function name suggests a friend-only scope. Confirm the intended audience and ensure the UI's consent language accurately explains who can see these fields. If the intended audience is friends only, implement and test a connection predicate before treating this function as cleared.

## Remaining test requirements

Static catalog inspection cannot prove runtime behavior. Before any grant reduction or security closure:

1. Test each function under anon, authenticated learner, guardian, non-Founder staff, Founder at AAL1 and Founder at AAL2 as applicable.
2. Specifically test all private answer-key RPCs with learner, staff without content permissions, admin AAL1 and admin AAL2.
3. Test Monitor permission boundaries independently for `ai.view`, `analytics.view`, `finance.view`, `hr.view`, `hr.manage`, `infrastructure.view`, and `roles.manage`.
4. Test cross-learner UUID substitution on storage, profile, group, game, XP, award, and friend/leaderboard functions.
5. Test revoked/expired department roles and disabled accounts.
6. Run Student and Monitor regression suites after any changes.
7. Re-run Security Advisor and compare the result.

## Disposition

- No production changes were made during this audit.
- No blanket EXECUTE revocation is recommended.
- The catalog confirms no anon/PUBLIC EXECUTE on these 77 functions and fixed function-level search_path settings on all 77.
- The remaining Security Advisor finding must be addressed by documenting intended callers and reducing grants only where a function is not intended for direct authenticated RPC use.
- The friend-public-details audience question remains open for product/privacy confirmation.


## Follow-up: private peer-eligibility helper and client-facing call paths

A second live-catalog pass traced every database function body that references `private.studyspace_peer_chat_eligible(uuid)`. The helper is used internally by these public `SECURITY DEFINER` functions:

- `can_message_studyspace_user(uuid)`: permits peer messaging only when both learners are eligible and an accepted connection exists; admin/learner-to-admin paths are separately handled.
- `get_studyspace_message_contacts()`: returns staff contacts to active learners and accepted peer contacts only when both parties meet the eligibility rule.
- `studyspace_group_peer_eligible(uuid)`: limits a learner's own eligibility check to their own UUID (or an admin check).
- `invite_studyspace_group_member(uuid, uuid)`: validates the invitee and, for non-admin inviters, the inviter before allowing group invitations.
- `admin_add_studyspace_group_member(uuid, uuid)`: requires the Monitor admin check and validates the learner before adding them.
- `get_studyspace_friend_overview()` and `get_studyspace_friend_suggestions(integer)`: require an active learner and use eligibility checks when returning peer connections/suggestions.
- `search_studyspace_learners(text)`: returns a `can_invite` result derived from both parties' eligibility.
- `sync_studyspace_classroom_members_for_learner(uuid)` and `sync_studyspace_auto_groups_for_learner(uuid)`: use eligibility as part of automatic group membership maintenance.
- `notify_studyspace_group_message()`: sends group notifications only to active, eligible group members.

The helper itself only returns a boolean for a supplied learner UUID, based on active learner status and either age 18+ or verified guardian consent. It returns no profile fields. Nevertheless, direct execution by a learner would allow probing the eligibility state of arbitrary learner UUIDs. The reviewed Student frontend callsites use the public wrappers (friends overview/suggestions/search and group/message flows); no direct frontend call to the private helper was found in the inspected Student and Monitor source paths. This is a privacy-minimization issue even though the result is only a boolean.

**Initial remediation hypothesis superseded by the invoker-path check below:** do not revoke `authenticated` EXECUTE yet. The helper is called by at least one public function that executes with invoker privileges, so removing the grant would break that supported Monitor workflow. A narrower grant change is not safe until the invoker wrapper is deliberately redesigned and regression-tested.

## Follow-up: client callsite spot checks

The following current default-branch client callsites were inspected as examples of direct RPC consumers:

**Student app**
- `src/components/StudentFriendsPage.tsx`: calls `get_studyspace_friend_public_details`, `get_studyspace_friend_overview`, `get_studyspace_friend_suggestions`, `set_studyspace_leaderboard_visibility`, and `search_studyspace_learners`.
- `src/components/StudentGamesPage.tsx`: calls `get_studyspace_game_catalog_with_availability`, `start_studyspace_game`, and `guess_studyspace_game_letter`.
- `src/components/ReadingLibrary.tsx`: calls `submit_studyspace_book_answer`.
- The inspected Student callsites do not invoke the private peer-eligibility helper or the private answer-key functions directly.

**Monitor app**
- `src/App.tsx`: uses `main_has_active_monitor_role`, `main_is_founder`, `main_has_permission`, and `monitor_capture_client_telemetry` for access and telemetry.
- `src/components/ReadingLibraryManager.tsx`: calls `save_studyspace_book_question_answer_key` when storing private book answer keys.
- `src/components/GameContentGovernancePage.tsx`: calls `save_studyspace_game_answer_key`, reviewer verification, review submission, approval, review outcome and retirement RPCs. It writes question/review metadata through the authenticated client; answer keys are sent separately to the private-key RPCs.
- `src/components/MonitorDocumentsPage.tsx`: no direct RPC call was found in the inspected component; its document query path is separate.

These are targeted callsite checks, not a complete repository-wide mapping of every RPC. A full grant decision still requires the complete function inventory, generated type/callsite reconciliation, and runtime role tests.

## Updated disposition

- The private peer-eligibility helper is an internal policy primitive, not a documented frontend RPC. However, `admin_add_studyspace_group_member(uuid, uuid)` is a public authenticated invoker function that calls it, so authenticated EXECUTE is currently required by this call path.
- Do not revoke authenticated EXECUTE until that invoker path is redesigned with an explicit privilege/RLS review and tested end-to-end.
- No production grants, policies, database objects or learner data were changed during this follow-up.


## Follow-up: live ACL, invoker dependency and Edge Function scan (11 December 2026)

A fresh production catalog query resolved the helper's exact identity signature as `private.studyspace_peer_chat_eligible(p_learner uuid)`. Its owner is `postgres`. The effective ACL is:

| Role | EXECUTE |
|---|---|
| `anon` | No |
| `authenticated` | Yes |
| `service_role` | Yes |
| Function owner (`postgres`) | Yes |

This corrects the earlier wording that grouped anon and authenticated together: the live ACL does **not** grant anon execution. `authenticated` and `service_role` have explicit grants; owner execution is retained.

The key dependency is `public.admin_add_studyspace_group_member(uuid, uuid)`. The live definition is **SECURITY INVOKER** (not SECURITY DEFINER), has authenticated EXECUTE, performs `public.is_studyspace_admin()` before proceeding, validates an active learner and group type/school/level constraints, then calls the private eligibility helper. Because it runs with the caller's privileges, the authenticated grant on the private helper is currently needed for this path. Revoking authenticated EXECUTE without changing this wrapper would cause the Monitor admin-add-member workflow to fail at the helper call. Do not apply the previously suggested grant revocation as-is.

Other listed public wrappers are owned by `postgres` and several are SECURITY DEFINER, but this does not make a blanket revoke safe while the invoker dependency remains. Any future redesign of the admin wrapper must explicitly review its table privileges, RLS behavior, `is_studyspace_admin()` AAL2 check, group-type restrictions and cross-school/grade checks before considering SECURITY DEFINER.

A repository-wide scan of the 39 TypeScript/JavaScript files under `supabase/functions/` in the Monitor default branch found no literal reference to `studyspace_peer_chat_eligible`. This is a source scan of the current default branch, not proof about deployed code outside that repository or dynamically constructed SQL.

**Disposition:** retain the current grants for now; do not create or apply a migration that revokes authenticated EXECUTE. The privacy-minimization concern remains because a direct authenticated caller with access to the private schema may be able to probe arbitrary UUID eligibility. Confirm whether `private` is exposed through PostgREST, then decide whether the schema should be removed from exposed schemas or whether a carefully reviewed wrapper redesign is justified. No production change was made.

## Follow-up: leaderboard/public-profile RPC callsite and scope check (11 December 2026)

The production definition of `public.get_studyspace_friend_public_details(uuid[])` was re-read alongside the current Student `src/components/StudentFriendsPage.tsx` caller.

**Database behavior observed**
- Requires an active Study Space learner.
- Rejects a null/empty list by returning no rows and caps each request at 24 UUIDs.
- Returns only active learner profiles other than the caller.
- When `student_leaderboard_preferences.is_visible` is false (including no preference row), it returns the learner UUID and `is_visible=false`, but blanks institution type, avatar, XP total and awards.
- When visibility is true, it returns institution type, avatar path, XP total and award summary.
- It does not itself require an accepted connection between the caller and each requested learner.

**Current Student caller behavior observed**
- `StudentFriendsPage.tsx` obtains IDs for detail enrichment from the database-returned friend overview, suggestion list, and learner search results.
- It batches those IDs in groups of at most 24 and calls the RPC for those curated results.
- Search results are obtained through the learner-search RPC rather than arbitrary UUID entry in this component.

**Assessment**
- The normal UI path limits requests to learners already returned by the friend/suggestion/search discovery functions, which reduces casual arbitrary-ID probing through this screen.
- The RPC remains independently callable by any authenticated learner who can reach it. A caller could submit UUIDs not supplied by the UI and test whether an active learner exists; the boolean visibility result also confirms whether public-profile fields are opted in.
- This is not equivalent to disclosure of private profile fields when visibility is false, but it is a learner-existence/opt-in-state side channel for callers who already know or obtain UUIDs.
- The function's current name and friend context may imply a connection-only audience, but the UI also uses it for suggestions and search. Confirm the intended product rule: (a) globally discoverable opted-in profiles, or (b) accepted connections only. Do not add a connection predicate until the product owner confirms the intended visibility model.

**Recommended follow-up:** if the intended model is discovery-wide opt-in, retain the current behavior but document the scope in the student-facing privacy/leaderboard explanation and consider returning no row for non-visible profiles to reduce the UUID existence signal. If the intended model is friends-only, enforce accepted-connection membership in the RPC and update suggestion/search UI to avoid requesting details until a connection is accepted. In either case, add RPC tests for visible, non-visible, nonexistent, inactive and unconnected UUIDs, including a maximum-size batch.

No database or application behavior was changed in this review.


## Follow-up: Supabase Data API exposed-schema setting confirmed by owner (11 December 2026)

The project owner inspected the Supabase Dashboard under Project Settings → Data API/API and reported that the exposed-schema checklist showed:

- `public`: checked
- `graphql_public`: checked
- `private`: not checked

**Assessment:** based on the Dashboard setting displayed to the owner, the `private` schema is not configured as an exposed PostgREST/Data API schema. This is a meaningful reduction in direct client reachability for `private.studyspace_peer_chat_eligible(uuid)`; it also resolves the previously open question about whether the private schema was listed as exposed in the Dashboard.

**Important limits:** this is an owner-observed Dashboard configuration, not an independent API-level penetration test. It does not prove that no other access path exists (for example, privileged server-side credentials or a future configuration change), and it does not eliminate the need to keep the helper's ACL and invoker dependency understood. The authenticated EXECUTE grant remains necessary for the current SECURITY INVOKER `public.admin_add_studyspace_group_member(uuid, uuid)` call path unless that wrapper is deliberately redesigned.

**Disposition:**
- Do not add `private` to exposed schemas.
- Do not revoke authenticated EXECUTE from the helper as a quick fix; that would break the current invoker call path.
- Preserve `public` and `graphql_public` as currently configured; no Dashboard setting was changed during this review.
- Record the private-schema exposure concern as mitigated by the observed Data API configuration, subject to a controlled direct-API negative test and periodic configuration review.
- If the Exposed Schemas page presented a Save button, the owner should confirm that the displayed settings were saved. No change is required if the page was simply showing the already-saved configuration.

No production database objects, grants, policies, secrets, or learner data were changed.


## Follow-up: direct table ACL check for the 15 RLS-without-policy findings (11 December 2026)

A read-only production catalog/privilege query checked direct table privileges on all 15 tables reported by Security Advisor as RLS-enabled with no policies. The check covered SELECT, INSERT, UPDATE and DELETE for `anon`, `authenticated` and `service_role`.

**Observed results**
- For all 15 tables, `anon` has no direct SELECT, INSERT, UPDATE or DELETE privilege.
- For all 15 tables, `authenticated` has no direct SELECT, INSERT, UPDATE or DELETE privilege.
- The four `private` tables (book answer keys, game answer keys, game-bank retirement state, and gamification rate limits) have no direct SELECT/INSERT/UPDATE/DELETE privilege for any of those three roles.
- Among the 11 `public` tables, `service_role` has SELECT on guardian invite/verification records, learner storage reservations, PIN redemption attempts, student access PINs, student authentication attempts, student badge definitions, and game XP raw-event/settlement tables. It does not have those four checked privileges on the public game catalog or game sessions tables in this query.

**Assessment:** the Advisor's "RLS enabled, no policy" findings are not, by themselves, evidence that anonymous or authenticated clients can read or write these tables. The direct ACL check found no SELECT/INSERT/UPDATE/DELETE grants to `anon` or `authenticated` on any of the 15 tables. The private answer-key/rate-limit tables also had no direct grants to `service_role` in the checked privilege set; privileged access may occur through controlled owner/definer routines and must be assessed at those callsites.

**Limits:** this query did not test TRUNCATE, REFERENCES, TRIGGER, schema USAGE, object ownership, inherited role membership, storage/API routes, or every function-mediated path. It is a database privilege snapshot, not a live API test or complete RLS certification. Re-run after migrations and verify the intended service-role paths before changing grants or policies.

**Disposition:** do not add broad RLS policies merely to silence the Advisor. First preserve the no-client-grant boundary, map each intended service/definer access path, and add policies only where a real direct client use case is established. No grants, policies or table data were changed.


## Follow-up: SECURITY DEFINER search_path schema-creation boundary (11 December 2026)

A read-only production catalog query inspected schema privileges relevant to the SECURITY DEFINER functions whose fixed `search_path` includes `public`, `private`, `auth`, `extensions` or `vault`.

**Observed schema privileges**
- `anon` and `authenticated` have no CREATE privilege on `public`, `private`, `auth`, `extensions` or `vault`.
- `service_role` also has no CREATE privilege on those schemas.
- `anon` and `authenticated` have USAGE on `public`, `auth` and `extensions`; `authenticated` has USAGE on `private`, while `anon` does not.
- Neither `anon` nor `authenticated` has USAGE on `vault`.
- Schema owners observed: `public` is owned by `pg_database_owner`; `private` by `postgres`; `auth` and `vault` by `supabase_admin`; `extensions` by `postgres`.

**Assessment:** the current schema ACL snapshot does not allow ordinary anonymous or authenticated clients to create objects in the application schemas used by these fixed SECURITY DEFINER search paths. This reduces the risk of an untrusted client planting shadow objects in those schemas. It supports retaining the current fixed search paths pending function-by-function review rather than making broad search_path changes.

**Limits:** this is a point-in-time privilege check. It does not review every referenced object, ownership chain, extension function, trigger call path, temporary-object behavior, or future grant/migration. Some functions deliberately use `pg_catalog`, an empty search path, or additional trusted schemas; those still require code-level review. No schema grants, function definitions, or database objects were changed.


## Focused function review: role administration, learner XP, answer keys and guardian consent (11 December 2026)

This review inspected the live definitions, EXECUTE grants and relevant table triggers for the high-impact routines below. It was read-only.

### Role assignment and revocation

- `public.main_assign_role(uuid,text,timestamptz)` and `public.main_revoke_role(uuid,text)` are SECURITY DEFINER, executable by `authenticated`, not `anon`.
- Both require a non-null caller, `main_has_permission('roles.manage')` and `main_is_founder()`. The permission helper requires JWT AAL2, an active admin/staff profile and an unexpired role-permission mapping; the Founder helper additionally requires an active admin profile and the `founder_ceo` role.
- Assignment is restricted to staff profiles, rejects assigning the `founder_ceo` key through this pathway, and requires an existing role key.
- Revocation is restricted to staff profiles, rejects self-revocation and rejects revoking `founder_ceo` through this pathway.
- The live definitions do not insert a corresponding row into `audit_events`. The production trigger inventory also found no non-internal audit trigger on `main_user_roles` or `main_role_permissions`.

**Finding — role-change audit trail is not evident:** authorization controls are present, but the reviewed role assignment/revocation paths do not themselves produce an immutable application audit event, and no table audit trigger was found in the inspected tables. This weakens incident reconstruction and accountability for privileged access changes. It is not evidence that unauthorized role changes occurred.

**Recommended remediation (not applied):** add explicit audit events in the same transaction as assignment/revocation, recording actor UUID, target staff UUID, role key, operation, timestamp, expiry and whether the operation inserted, updated or deleted a mapping. Avoid recording secrets or unnecessary personal data. Add tests proving non-Founder, AAL1, expired-role and self-revocation attempts fail, and that successful Founder AAL2 operations create exactly one audit event. Review any other write path to `main_user_roles` before relying on function-only logging.

### Learner XP adjustment

- `public.adjust_studyspace_learner_xp(uuid,integer,text)` is SECURITY DEFINER; authenticated execute is granted, anon execute is not.
- It requires `is_studyspace_admin()`, limits a non-zero adjustment to -500 through +500, requires a 5–200 character reason and verifies that the target is a learner.
- It writes a uniquely keyed `student_xp_events` record with event type `admin_adjustment`, reason metadata and `auth.uid()` as `awarded_by`.

**Assessment:** the inspected function has substantive authorization, range, reason and actor-attribution controls. A separate audit event is not emitted by this function; the XP event itself is the primary recorded evidence. Confirm downstream XP aggregation and admin-event visibility in runtime tests.

### Book and game answer keys

- `get_studyspace_book_question_answer_keys(uuid)` requires `is_studyspace_admin()` (MFA-gated administrator helper) and returns keys only for the requested book.
- `save_studyspace_book_question_answer_key(uuid,jsonb,text,jsonb)` requires an authenticated MFA-verified Study Space administrator, bounds JSON payload sizes, checks the question exists and prevents edits while the question is published.
- `save_studyspace_game_answer_key(uuid,jsonb)` requires an active administrator with JWT AAL2, bounds the JSON payload and permits writes only for draft or changes-requested questions. It writes a content-audit row.
- All three deny anon EXECUTE. The read routine's authenticated grant is gated inside the function.

**Assessment:** no direct anonymous access was observed; function-level authorization gates are present. Positive and negative runtime tests are still required, especially learner attempts, staff-without-admin attempts, AAL1 attempts, and question/book ID substitution.

### Guardian consent

- The base `submit_studyspace_guardian_link_consent(...)` and wrapper `submit_studyspace_guardian_link_consent_v2(...)` have no EXECUTE grant for anon or authenticated in the live privilege snapshot.
- The base routine validates a 64-character token hash, one-time unredeemed/unrevoked/unexpired invite, affirmative guardian consent, exact current terms version, guardian name/relationship/contact format and learner age range (9–17), then records pending verification and marks the invite redeemed.
- The v2 wrapper records separate leaderboard consent and an audit event, and calls the base routine.
- The separate approval routine is not executable by anon/authenticated in the inspected ACL snapshot; it checks an active administrator identity supplied by the caller, verifies pending guardian consent and a learner awaiting guardian verification, then activates the learner and starts the exact 168-hour trial.

**Assessment / verification gap:** the database-side validation is substantial, but the browser-facing guardian journey depends on a trusted server-side invocation path. Inspect the deployed Edge Function/service-role caller and verify it authenticates the invite/token flow, prevents caller-controlled actor identity, and cannot be invoked as an unauthenticated arbitrary proxy. Do not grant direct client EXECUTE as a workaround.

### Overall disposition

No production definitions, grants, roles, triggers, data or policies were changed. The highest-priority actionable gap found in this focused review is the missing explicit audit record for department role assignment/revocation. The remaining items require controlled runtime tests and review of the deployed guardian Edge Function call path before any permission or code changes.


## Follow-up: role-change audit path and audit_events boundary — 11 December 2026

A second read-only production inspection refined the role-administration finding.

### Confirmed role function behavior

The live definitions of `main_assign_role(uuid,text,timestamptz)` and `main_revoke_role(uuid,text)` match the earlier review: both are SECURITY DEFINER, use fixed `search_path = public, auth`, require a non-null authenticated caller, `main_has_permission('roles.manage')`, and `main_is_founder()`. Assignment rejects the Founder role key and non-staff targets, then inserts or updates the mapping. Revocation rejects self-revocation and the Founder role key, then deletes the matching mapping. Neither definition inserts an audit event.

The permission helper checks JWT AAL2, an active admin/staff profile, and an unexpired permission mapping. The Founder helper checks an active admin profile with an unexpired `founder_ceo` role. These are meaningful authorization gates; the missing audit event is an accountability gap, not evidence that these functions are callable without authorization.

### Audit table can support a transactional event

The live `public.audit_events` table has:
- identity-always bigint primary key `id`;
- nullable `actor_id` referencing `profiles(id)`;
- required `event_type` and `target_type`;
- nullable text `target_id`;
- non-null JSONB `details` defaulting to an empty object;
- `created_at` defaulting to `now()`.

RLS is enabled (not FORCE). The only direct policy found is authenticated SELECT through `is_studyspace_admin()`; no INSERT policy was found. Table grants include broad SQL privileges for `anon` and limited privileges for `authenticated`, but RLS currently blocks direct anonymous reads/writes because there is no applicable anon policy, and authenticated inserts are not granted. This is a reminder that SQL grants and RLS policies must be reviewed together; do not treat a grant listing alone as proof of row exposure. No direct table grant or policy was changed.

Two AFTER INSERT triggers exist on `audit_events`: `monitor_bridge_audit_events_to_soc` and `monitor_sync_verified_subscription_payment_trigger`. The SOC bridge recognizes event names containing `role_changed` or `permission_changed` and writes a privacy-minimized security record to Monitor operations. Therefore a role audit event inserted in the same transaction would also enter the existing SOC bridge. The payment-sync trigger is also attached, so the new event type/details must be checked against its guard conditions before rollout.

The current table contains 84 events in the inspected snapshot and zero event types matching `%role%`. This is a point-in-time count, not a complete historical proof if events were pruned or logs migrated.

### Recommended implementation contract — not applied

Update both role RPCs so the business mutation and its audit insert occur in the same database transaction (the function call transaction). Suggested event types:
- `staff_role_assigned` for a new mapping;
- `staff_role_updated` when an existing mapping's expiry/assignment metadata changes;
- `staff_role_revoked` only when a mapping row was actually deleted.

Each event should use `actor_id = auth.uid()`, `target_type = 'staff_role'`, and `target_id = target_user_id::text`. Details should contain only the role key, operation, expiry (including explicit null for no expiry), and whether the mapping was newly inserted, updated, or deleted. Do not include email, phone, learner data, JWTs, secrets, or free-form sensitive content. Preserve current permission gates and Founder-role protections. Make revocation idempotent: if no row is deleted, either emit no event or explicitly record a distinct no-op event only if the product needs that evidence; do not falsely report a successful revocation.

Before deployment, inspect the payment-sync trigger guard and all other write paths to `main_user_roles`; ensure the SOC bridge does not misclassify these events. Add tests for:
1. Founder AAL2 successful insert, update, and revoke each produce exactly one event with correct actor/target and operation.
2. Non-Founder, AAL1, inactive profile, expired `roles.manage` permission, and missing permission all fail with no mutation and no event.
3. Self-revocation and attempts to assign/revoke `founder_ceo` fail with no event.
4. Unknown role and non-staff target fail with no event.
5. Revoke of a nonexistent mapping has documented idempotent behavior.
6. Audit insertion failure rolls back the role mutation.
7. Existing Monitor SOC bridge consumes the event without leaking personal data; payment-sync trigger has no side effect for these event types.

**Disposition:** the audit gap is now confirmed with table shape, policy boundary, trigger path and observed event counts. No production function, role, audit row, grant, policy or trigger was changed.


### Payment-sync trigger compatibility check

The live definition of `monitor_sync_verified_subscription_payment()` was inspected after the above review. It immediately returns unless `NEW.event_type = 'learner_subscription_activated'`. The proposed `staff_role_assigned`, `staff_role_updated`, and `staff_role_revoked` event names therefore do not enter its payment validation or finance-entry path. This removes the previously noted trigger-compatibility uncertainty for those exact event names. The SOC bridge still receives them through its existing AFTER INSERT trigger. No trigger or event row was changed.


## Follow-up: learner leaderboard consent enforcement gap — 11 December 2026

### Live definitions inspected

Three production functions were compared:

1. `private.studyspace_leaderboard_eligible(uuid)` requires an active learner, date of birth, accepted supported terms, an active subscription or trial, and either age 18+ or an approved guardian verification with both `leaderboard_consent_given = true` and a recorded timestamp.
2. `public.get_studyspace_leaderboard()` applies that helper to both the requesting learner and every learner included in the ranked results. It also calls the gamification read rate limiter.
3. `public.set_studyspace_leaderboard_visibility(boolean)` checks only that the caller is an active learner. When `true`, it writes `is_visible=true` without calling `private.studyspace_leaderboard_eligible(auth.uid())`. Setting false is permitted and should remain available as a privacy-off action.

A separate function, `public.get_studyspace_friend_public_details(uuid[])`, checks only that the caller is an active learner and caps requests at 24 UUIDs. It does not check leaderboard eligibility for the caller or target learners. For any supplied active learner UUID, it returns the learner UUID and `is_visible` value; if visibility is true it additionally returns institution type, avatar storage path, XP total and award metadata. It does not require an accepted friend connection. The Student Friends UI calls it for suggestions, search results and connection rows, then creates signed avatar URLs when a returned row is visible.

### Security and privacy assessment

This is a confirmed consistency gap, not a hypothetical concern:
- A minor who has not obtained the separately recorded guardian leaderboard consent can call the visibility setter with `true`.
- The main leaderboard query will still exclude that learner because it applies `studyspace_leaderboard_eligible`.
- However, another active learner can call `get_studyspace_friend_public_details` with that learner's UUID and receive the opted-in profile details because the details RPC does not apply the eligibility helper to its targets.
- The details RPC also returns `learner_id` with `is_visible=false` for active learners who have not opted in. That makes the RPC a UUID-based active-profile existence oracle. UUIDs are high entropy, but the UI already receives UUIDs through search/suggestion/connection workflows; the function should not disclose unnecessary negative rows.
- The caller need not itself satisfy the separate leaderboard eligibility helper to invoke this details RPC.

The current Student UI wording says that turning visibility on makes the profile picture, school details, XP and awards visible to other learners and on the public leaderboard. The separate guardian consent field is therefore material to this feature, not merely a leaderboard display preference.

### Recommended corrective contract — not applied

1. In `set_studyspace_leaderboard_visibility(true)`, require `private.studyspace_leaderboard_eligible(auth.uid())`; reject enablement with a clear consent/eligibility error if false. Keep `false` always available to let a learner withdraw visibility.
2. In `get_studyspace_friend_public_details`, filter target profiles through `private.studyspace_leaderboard_eligible(p.id)` as defense in depth, in addition to requiring `pref.is_visible=true`. Return no row for hidden, ineligible, inactive or nonexistent UUIDs, so the RPC does not reveal negative profile-existence information.
3. Decide explicitly whether a viewer who is not leaderboard-eligible may nevertheless see another learner's public details on Friends. The strict privacy-consistent default is to require `private.studyspace_leaderboard_eligible(auth.uid())` in this RPC too; if product requirements intend all active learners to see opted-in public cards, document that distinction and retain the target eligibility check.
4. Add regression tests: adult enable succeeds; minor without guardian leaderboard consent cannot enable; minor with approved guardian leaderboard consent can enable; turning visibility off always succeeds; ineligible target returns no row even if a stale preference is true; non-visible target returns no row; arbitrary UUID batches reveal neither hidden profile existence nor details; expired trial/subscription is handled according to the helper; leaderboard query and friend details remain consistent.
5. Review the Student Friends UI's privacy text and error handling so an eligibility rejection explains that separate guardian leaderboard consent is required, without exposing guardian records.

### Deployment disposition

No learner preference, guardian record, profile, function, grant or policy was changed. No production RPC was called with a live learner identity. Treat this as a high-priority pre-publication privacy/security blocker for the leaderboard feature until the setter and details RPC are corrected and tested.


## Follow-up: learner directory search bypasses peer-eligibility filtering — 11 December 2026

The live `private.studyspace_peer_chat_eligible(uuid)` helper returns true only for an active learner who is either at least 18 or has an approved guardian verification with consent and a verification timestamp.

The live `public.search_studyspace_learners(text)` function checks only that the caller is an active learner. It searches all active learner profiles by preferred name, full name or Student ID and returns the matching learner UUID and display name. Institution, education level, grade, curriculum and country are returned when the target's leaderboard visibility preference is true. The function computes `can_invite` as the conjunction of caller and target peer eligibility, but it does not filter ineligible targets from the result set and does not reject an ineligible caller.

This is materially different from `get_studyspace_friend_suggestions`, which returns no results unless the caller is peer-eligible and filters each target through the peer-eligibility helper. The Friends UI uses `search_studyspace_learners` for live search and renders the returned learner name even when `can_invite=false` (with a disabled “Not available yet” action). Thus the current search endpoint discloses discoverable names and stable learner UUIDs for active learners who have not met the peer-chat/guardian-consent gate, and permits an ineligible caller to enumerate matching names. This may defeat the intended privacy boundary even though it blocks the actual invitation.

### Recommended correction — not applied

- Require `private.studyspace_peer_chat_eligible(auth.uid())` before performing peer-directory search; return no rows or a clear eligibility error for an ineligible caller.
- Add `and private.studyspace_peer_chat_eligible(p.id)` to the target profile filter, matching the suggestions RPC.
- Keep `can_invite` as defense in depth if the UI needs it, but it should not be the only enforcement.
- Preserve the existing query length cap, result limit and safe conditional education fields.
- Test adult and guardian-approved callers, unapproved minors as callers, adult/approved targets, unapproved-minor targets, inactive targets, exact Student ID match, and mixed batches. Ineligible callers/targets should not appear in the returned rows.
- Verify that this restriction aligns with the intended Study Space friend-discovery product policy before release; the conservative default is that a learner must be peer-eligible to be discoverable in peer search.

No production RPC, profile, guardian record, permission or learner data was changed. This is an additional high-priority privacy gate to resolve alongside the leaderboard consent issue.


## Critical follow-up: accepted friend-connection forgery via mutable requester_id — 11 December 2026

### Production policy and privilege facts

The live `public.student_connections` table has RLS enabled. The authenticated UPDATE policy is:

- `USING`: the current row has `addressee_id = auth.uid()` and `status = 'pending'`.
- `WITH CHECK`: the resulting row has `addressee_id = auth.uid()`, status is `accepted` or `rejected`, and for acceptance both the caller and resulting `requester_id` pass `private.studyspace_peer_chat_eligible`.

The policy does not require the resulting `requester_id` to equal the original row's `requester_id`. Production grants give `authenticated` table-level UPDATE and column-level UPDATE on `requester_id`, `addressee_id`, and `status` (as well as other table columns).

The only relevant trigger is an AFTER INSERT OR UPDATE OF status notification trigger. On acceptance it sends a notification to `NEW.requester_id`, stating that `NEW.addressee_id` accepted the request. It does not verify that the requester ID is unchanged.

### Impact

A recipient of a legitimate pending request can submit an UPDATE that changes `requester_id` to a different eligible learner while setting the status to `accepted`. The existing WITH CHECK evaluates the changed requester ID, not the original requester ID. If the row satisfies the remaining constraints, it can become an accepted connection between the recipient and a learner who never sent or accepted that request. The notification trigger then sends an acceptance notification to the substituted requester.

This can forge a friendship and, because the direct-message authorization function allows messaging across accepted connections when both parties pass peer eligibility, can potentially create an unauthorized peer-messaging relationship. The direct-message RLS policies themselves call `can_message_studyspace_user`; the weak point is the mutable identity on the connection row that this authorization function trusts.

The risk is confirmed by comparing the live policy, UPDATE grants, and trigger definition. No exploit request was issued and no learner row was modified.

### Required remediation before peer messaging is enabled

1. Remove table-level UPDATE from `authenticated` on `student_connections`, then grant UPDATE only on the response field(s) actually needed by the client (currently `status`, and `updated_at` only if the client still writes it). Do not grant UPDATE on `requester_id`, `addressee_id`, pair-key columns, or other identity/creation fields.
2. Prefer a narrow SECURITY DEFINER response RPC that accepts only the connection UUID and accept/reject decision, verifies `auth.uid() = addressee_id` and pending status, rechecks both peer-eligibility predicates on acceptance, changes only status, and emits the notification transactionally. If using an RPC, revoke direct UPDATE from authenticated clients rather than leaving both paths open.
3. Preserve INSERT policy checks requiring the caller as requester, pending status, and peer eligibility for both participants.
4. Add regression tests for normal accept/reject, altered requester ID, altered addressee ID, identity-field updates, non-recipient response, already-responded request, ineligible caller/target, and notification recipient integrity. Verify a forged relationship cannot authorize direct messages.
5. Review all app and Monitor code paths that update `student_connections` before removing broad UPDATE rights; the Student UI currently updates status and `updated_at` only.

### Disposition

**Critical pre-launch blocker.** This is an authorization-integrity flaw in a child/learner social feature. Do not treat the peer-chat eligibility checks as sufficient while a recipient can mutate the identity of the pending requester. No production policy, grant, trigger, connection row, message or notification was changed.


## Follow-up: peer-chat age floor and discovery-surface consistency — 11 December 2026

Monitor draft PR [#130](https://github.com/Mayendzeke/studyspace-monitor/pull/130), current reviewed head `97b2b762b17d875d97ad0c70abcd0e7dbd9b7b67`, proposes migration `20261211210000_studyspace_peer_chat_minimum_age_nine.sql`. The change centralizes a minimum age of 9 for peer-to-peer eligibility while preserving approved guardian consent for minors. It does not intend to block learner-to-admin/teacher support messaging.

The migration also aligns adjacent authorization surfaces: direct/group attachment reads follow message authorization; group roster, receipt and presence reads require eligible peer participants and relevant membership; the friend-public-details RPC requires an eligible caller; friend-request pair keys are derived from participant IDs and protected by a CHECK constraint; authenticated notification clients can update only `read_at`, leaving content and routing server-controlled.

The migration ledger on the PR branch lists this file as pending only. It is not remotely applied. GitHub Actions run `48720491230` passed the isolated PostgreSQL 16 fixture applying the actual prior peer-privacy migration and this proposed migration, followed by authorization/RPC assertions; the full regression/build/Edge Function type-check job also passed. The PR deploy job was correctly skipped. Runs `48720490991` and `48720490993` passed the additional regression and Google integration workflows. The main-branch ledger test passed in push run `48704703530`.

**Disposition:** source review found no blocking issue in this pass, but this is not a production security certification. PR #130 remains draft/unmerged and no production database object or learner record was changed by it. After explicit owner approval and merge, apply the migration in a controlled release and verify live grants, policies, trigger behavior and helper execution. Retain synthetic-only evidence as such; do not describe it as real learner/device testing.


## Follow-up: notification column-level ACL finding — 11 December 2026

A read-only production privilege check found that the `authenticated` role currently has column-level `INSERT` and `UPDATE` grants on `public.studyspace_notifications`. The grants include `title`, `user_id` and `read_at`.

This matters because a table-level `REVOKE INSERT, UPDATE, DELETE` does not remove separately granted column-level privileges. A migration that performs only the table-level revoke would leave authenticated column-level INSERT/UPDATE capability in place.

The finding was corrected in the draft Monitor PR #130 migration:

- Explicitly revoke INSERT on all ten notification columns from `authenticated`.
- Explicitly revoke UPDATE on all ten notification columns.
- Grant only UPDATE on `read_at`.
- Preserve SELECT access used by the Student notification centre and server-side notification emission.
- Extend the PostgreSQL 16 fixture to assert that column-level INSERT is denied, `read_at` UPDATE remains available, and protected notification fields remain immutable.

Corrected PR head: `294092ce076d237e5561016498508e49556387f9`.

Validation:
- Monitor regression/build run `48724047240` passed.
- Google integration run `48724047227` passed.
- Monitor build plus synthetic PostgreSQL 16 integration run `48724047250` passed; the PR deploy job was skipped as expected.
- Production was not changed. The currently observed column-level grants remain until PR #130 is explicitly approved, merged and its migration applied.

Scope limitation: the PostgreSQL fixture is synthetic and does not replace post-application production ACL inspection or authenticated-session authorization tests.


## Production deployment: peer-chat age floor and notification ACL — 11 December 2026

Monitor PR #130 was merged, followed by correction PR #134 after the first controlled migration attempt was rejected because production's `student_connections.pair_low` and `pair_high` are stored generated columns. PostgreSQL rolled back that rejected transaction; it made no partial production changes.

PR #134 changed the migration to assert the existing generated expressions (`LEAST(requester_id, addressee_id)` and `GREATEST(requester_id, addressee_id)`) and the existing unique-pair index, without trying to write to generated columns or add a redundant trigger/constraint. The synthetic PostgreSQL fixture was updated to model generated columns.

The corrected migration was then applied successfully. Supabase recorded hosted version `20261211061243` for source migration `20261211210000`. Production catalog verification confirmed:
- `private.studyspace_peer_chat_eligible(uuid)` is SECURITY DEFINER with an empty fixed search_path and includes the Eswatini-local-date age >= 9 predicate; adults (18+) or minors with approved guardian consent are eligible.
- Anonymous EXECUTE is denied; authenticated and service-role EXECUTE remain available.
- `pair_low` and `pair_high` remain stored generated columns with the expected LEAST/GREATEST expressions; `student_connections_unique_pair` remains present.
- Authenticated notification INSERT and DELETE are denied, including column-level INSERT; UPDATE on `read_at` is allowed, while UPDATE on protected content fields is denied.
- Expected group roster, group receipt, presence and attachment-read policies are installed.

The Monitor deployment for the corrected migration commit succeeded, including the full regression suite, Deno Edge Function type-checks, synthetic PostgreSQL integration and Pages deployment.

A subsequent ledger-only commit added hosted version `20261211061243` to `remoteApplied` and its source mapping. Its first CI run failed only because `scripts/migration-ledger-source.test.mjs` had not yet included the new hosted timestamp in its expected list. The test was corrected in commit `3b48c33b075bf1e7298f6f0ff9b20aff343c6fe0`. A workflow for that final test-only commit was not visible at the time of this documentation update; do not claim that last test correction has passed CI.

**Limitations:** These are production catalog/ACL checks plus synthetic integration evidence. They are not real authenticated learner-session tests, real-device tests, or a full security certification. In particular, learner-to-admin support messaging and age-eligible direct/group messaging still require isolated test-account validation.