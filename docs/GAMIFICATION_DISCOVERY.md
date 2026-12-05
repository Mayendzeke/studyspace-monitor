# Gamification Phase 1 — Discovery Report

Date: 2026-12-05
Branch: `feature/phase1-gamification`
Base: `main`

## Scope and method

Read the Monitor development standard and pull-request template, inspected the recursive `main` tree, Supabase migration history, existing gamification migrations/RPCs, guardian verification, notification/presence, audit, and RBAC migrations, plus package scripts and relevant tests.

## Existing XP and activity foundation

- `public.student_xp_events` is already the authoritative XP ledger. It has `learner_id`, `event_key`, `event_type`, `points`, `metadata`, `awarded_by`, and `created_at`; it has a unique constraint on `(learner_id, event_key)` and a learner/timeline index.
- RLS is enabled. Learners and Monitor administrators have scoped read policies; browser roles have no direct insert/update/delete access to the XP ledger. Existing trusted triggers and security-definer RPCs award XP.
- `public.student_daily_activity` is the existing activity/streak source, keyed by learner and activity date. `private.record_studyspace_daily_activity()` updates it and uses `Africa/Mbabane` dates.
- Existing XP paths include profile completion, assessment completion/pass, planner task completion, referrals and daily login. The daily-login RPC is `claim_studyspace_daily_login_reward()`; it is idempotent by a learner/date event key.
- Existing gamification read RPCs include `get_studyspace_gamification_summary()` and the Monitor-only `get_studyspace_monitor_gamification_overview()`. The latter contains private learner identifiers and is not suitable for student-facing leaderboard reuse.
- The existing event-type check constraint does not yet include a game-result event type. A new additive migration must extend it carefully.
- Existing tests include `scripts/gamification-rpc-ambiguity.test.mjs` and `scripts/guardian-verification.test.mjs`.

## Existing level formula — preserve it

The current learner summary computes:

`level = floor(sqrt(max(total_xp, 0) / 100)) + 1`

Cumulative XP required for level L is `100 * (L - 1)^2`: levels begin at 0, 100, 400, 900, 1,600, etc. Existing titles are Explorer, Apprentice, Scholar, Achiever, Master and Legend. The brief explicitly says to preserve an existing level definition, so new level RPCs and tests must retain this formula and expose a formula version; do not substitute the proposed triangular formula.

## Existing privacy, guardian, audit and identity structures

- `profiles` uses `id`, `role`, `account_status`, `preferred_name`, `full_name`, and `institution` (the existing school/institution field), plus education and grade fields.
- `guardian_verifications` and `guardian_verification_invites` already exist. The peer-eligibility helper checks an active learner and either an adult date of birth or an approved guardian verification with consent and a verification timestamp. Leaderboard visibility must reuse the actual guardian rules and default to hidden; it must not infer consent from account activation alone.
- `student_connections`, `studyspace_user_presence`, and `studyspace_notifications` already exist with RLS and scoped access.
- `audit_events` is an existing audit sink used by trusted database functions.
- `main_roles` and `main_permissions` exist from the Monitor RBAC foundation. Their existence does not grant learner access to leaderboard data.

## Repository/design findings

- The Monitor is the source of truth for shared Supabase migrations and Edge Functions. Its package scripts are `npm run typecheck`, `npm test` (`node --test scripts/*.test.mjs`) and `npm run build`.
- The existing development standard requires Monitor's established dimensional/neumorphic treatment, coherent Study Space branding, light/dark and responsive checks, accessibility, reduced motion, and verified builds.
- No badge definitions/student badges, game rules/sessions, game submission RPC, or student leaderboard RPC were found in the inspected migration history. The existing Monitor gamification overview is administrative and exposes learner IDs/grade, so it must not be repurposed for learners.

## Verification boundary

This is source discovery only. No local install, typecheck, tests, build, live Supabase inspection, migration application, deployment, merge, or production database write has been performed. These must not be described as passed.

## Safety boundary

This branch is based on `main`. No production branch, deployment configuration, or production database has been changed.
