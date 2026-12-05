# Gamification Phase 1 — Backend Implementation Status

Branch: `feature/phase1-gamification`
PR: https://github.com/Mayendzeke/studyspace-monitor/pull/78
Student companion: https://github.com/Mayendzeke/planner/pull/88

## Implemented on this branch

- Private, RLS-protected, learner/action-scoped fixed-window RPC rate-limit counters.
- Transaction-level advisory locking to serialize concurrent counter updates.
- Rate limits on learner progress summary, badge reads, leaderboard reads and leaderboard preference changes.
- Server-owned badge definitions and idempotent badge awards based on the existing XP ledger and Africa/Mbabane activity dates.
- Opt-in learner leaderboard; participation is hidden by default and requires the existing adult/guardian eligibility helper.
- Leaderboard RPC returns rank, display name, institution, total XP and level only. It does not return learner UUIDs or Student IDs.
- Added migration contract tests.

## Migrations added (not applied)

- `20261205002600_studyspace_gamification_rate_limits.sql`
- `20261205002700_studyspace_badges_and_leaderboard.sql`
- `20261205002800_studyspace_leaderboard_visibility_read.sql`
- `20261205002900_studyspace_gamification_rpc_rate_limits.sql`
- `20261205003000_studyspace_scored_game_sessions.sql`

These files are branch-only proposals. They have not been added to the applied-versions ledger and have not been executed against Supabase.

## Not yet implemented

- Complete reviewed question banks (the current seed has one English starter challenge per scored game).
- Full game-specific browser play experiences, including the two local-only pass-and-play games.
- Student-side offline queue, retry and sync-state UX.
- Full database integration tests against a disposable Supabase/Postgres instance.
- SQL review for deployment and rollback by a database operator.

## Verification boundary

The latest Monitor CI run passed the complete Node regression suite, typecheck, Edge Function checks, production build and Google integration checks. No SQL execution, Supabase connection, production migration, merge or deployment has been performed. No SQL execution, Supabase connection, production migration, merge or deployment has been performed in this session.
