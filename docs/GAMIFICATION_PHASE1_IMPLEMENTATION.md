# Gamification Phase 1 — Backend Implementation Status

Branch: `feature/phase1-gamification`
PR: https://github.com/Mayendzeke/studyspace-monitor/pull/78
Student companion: https://github.com/Mayendzeke/planner/pull/88

## Implemented on this branch

- Private RLS-protected learner/action-scoped fixed-window RPC rate limits for game starts, letter guesses, game submissions, progress reads, badge reads and leaderboard reads.
- Transaction-level advisory locks serialize rate-limit counters and the daily game-XP cap.
- Server-owned badge definitions and idempotent badge awards based on the existing XP ledger and Africa/Mbabane activity dates.
- Opt-in learner leaderboard, hidden by default, gated by verified adult status or a separate, recorded guardian consent specifically for leaderboard disclosure; the RPC returns rank, display name, institution, XP and level only.
- Server-owned catalogue and scored sessions for all 12 games; answer keys remain in private-access tables and are never returned to the browser.
- Five English starter rounds per scored game (60 total), with minimum/maximum age bands, source references and exclusion of educator-review content.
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

## Remaining release gates

- Execute migrations against a disposable Postgres/Supabase database and verify SQL compilation, RLS, grants, RPC signatures, concurrency, idempotency and rollback.
- Educator review and continued expansion of the starter question bank against Eswatini curriculum sources.
- Complete visual inspection of the captured Student viewport screenshots in both themes.

## Verification boundary

Latest completed Monitor CI checks include the Node regression suite, typecheck, Edge Function checks, production build and Google integration checks. A dedicated CI workflow applies all five migrations to disposable PostgreSQL, executes database assertions for catalogue/session behaviour, XP idempotency/caps, leaderboard privacy and guardian-eligibility gating, rate limits and Rescue failure handling, then reapplies all migrations to verify idempotency. These tests use fixtures for pre-existing Study Space schema/helpers; they are not a live Supabase project test. The deploy job is skipped on this feature branch. No Supabase connection, production migration, merge or deployment has occurred.
