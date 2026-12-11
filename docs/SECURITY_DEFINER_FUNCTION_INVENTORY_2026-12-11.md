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
