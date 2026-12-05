# Gamification Phase 1 — Backend Implementation Status

Branch: `feature/phase1-gamification`
PR: https://github.com/Mayendzeke/studyspace-monitor/pull/78
Student companion: https://github.com/Mayendzeke/planner/pull/88

## Implemented on this branch

- Private RLS-protected learner/action-scoped fixed-window RPC rate limits for game starts, letter guesses, game submissions, progress reads, badge reads and leaderboard reads.
- Transaction-level advisory locks serialize rate-limit counters and the daily game-XP cap.
- Server-owned badge definitions and idempotent badge awards based on the existing XP ledger and Africa/Mbabane activity dates.
- Opt-in learner leaderboard, hidden by default, gated by an active learner account with accepted Study Space terms, a current subscription or trial, and verified adult status or separate recorded guardian consent specifically for leaderboard disclosure; the RPC returns rank, display name, institution, XP and level only.
- Server-owned catalogue and scored sessions for all 12 games; answer keys remain in private-access tables and are never returned to the browser.
- Five English general skill-practice rounds per scored game (60 total), with age bands and source references. These are not represented as official ECESWA syllabus or exam questions; the server excludes any future item marked for educator review.
- The Rescue letter-guess RPC returns only a masked word, tracks incorrect guesses and ends the round after six misses.
- Seven-day offline submission window, idempotent session requests, learner-owned sessions, server-side answer validation, daily XP cap, audit event and integration with existing XP/activity/badge ledgers.
- Digital Charades and Taboo Trivia are catalogued as local-only and do not award server XP.

## Migrations added (not applied)

- `20261205120000_studyspace_gamification_rate_limits.sql`
- `20261205120001_studyspace_badges_and_leaderboard.sql`
- `20261205120002_studyspace_leaderboard_visibility_read.sql`
- `20261205120003_studyspace_gamification_rpc_rate_limits.sql`
- `20261205120004_studyspace_scored_game_sessions.sql`

All five remain under `pending` in the branch migration ledger. They are not in the applied versions list and have not been executed against Supabase.

## Release-readiness boundary

- The disposable PostgreSQL 16 workflow applies all five migrations, tests under the `authenticated` role, verifies direct access to private question/session tables is denied, tests both guardian-consent capture paths, checks RPC behaviour, privacy, rate limits, XP idempotency/caps and Rescue failure handling, then reapplies migrations to verify idempotency.
- The Student browser workflow exercises both gamification screens, launches a scored challenge, checks horizontal overflow at 320, 375, 390, 768, 1024 and 1440 px in light and dark themes, and uploads a 24-image screenshot artifact. This is headless browser coverage, not a physical-device test.
- The five migrations are now ordered after the latest migration recorded in the connected Supabase project (`20261205083300`). They remain pending and have not been applied to the hosted project.
- A cloud Supabase integration run still requires an isolated Supabase environment. No paid branch or additional hosted project was created, and production was not used as a test target.
- The starter rounds are general English enrichment. Educator review is required before describing them as ECESWA syllabus-aligned or adding official syllabus-specific / SiSwati content.

## Verification boundary

Latest completed Monitor CI checks include the Node regression suite, typecheck, Edge Function checks, production build and Google integration checks. A dedicated CI workflow applies all five migrations to disposable PostgreSQL, executes database assertions for catalogue/session behaviour, XP idempotency/caps, leaderboard privacy and guardian-eligibility gating, rate limits and Rescue failure handling, then reapplies all migrations to verify idempotency. These tests use fixtures for pre-existing Study Space schema/helpers; they are not a live Supabase project test. The deploy job is skipped on this feature branch. No production SQL, migration, merge or deployment has occurred. The hosted project was checked read-only for project health and migration history.
