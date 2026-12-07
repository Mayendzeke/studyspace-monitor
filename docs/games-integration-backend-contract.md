# Games Integration Backend Contract

**Status:** Design only; no SQL has been applied.
**Feature branch:** `feature/phase-games-integration-system`
**Student design:** https://github.com/Mayendzeke/planner/blob/feature/phase-games-integration-system/docs/superpowers/specs/2026-12-07-games-integration-system-design.md

## Existing backend assets to preserve

The current migration set includes `studyspace_game_catalog`, `studyspace_game_questions`, private `studyspace_game_answer_keys`, learner-owned `studyspace_game_sessions`, `get_studyspace_game_catalog()`, `get_studyspace_game_catalog_with_availability()`, `start_studyspace_game()`, `guess_studyspace_game_letter()`, `submit_studyspace_game()`, XP ledger integration, rate limits, badge evaluation and opt-in leaderboard protections.

Do not remove or weaken these assets. The existing seed catalog contains 12 scored games and two local-only games. Content seeding is intentionally omitted pending educator review.

## Required changes (additive)

1. Reconcile the current deployed migration chain and actual SQL function signatures before writing any migration.
2. Introduce a protocol version and content/rules version on server-issued sessions.
3. Support game-specific challenge state and action validation without returning private answer keys.
4. Add an idempotent verified submission contract. Server derives score from approved answer keys and accepted action history; never accept a client score as authority.
5. Preserve session ownership, active learner eligibility, age band, approval status, expiry, request idempotency, rate limits, XP daily cap and audit trail.
6. Ensure practice mode never invokes backend reward functions and never creates official game XP events.
7. Add daily challenge assignment with server date/seed and approved content references.
8. Keep educator approval and answer-key publication atomic; only approved active content with a matching private key can become verified-playable.
9. Preserve separate guardian consent for leaderboard disclosure and all existing privacy restrictions.
10. Keep all new public-schema tables RLS-enabled and restrict direct access; keep answer keys in the private schema. SECURITY DEFINER routines require explicit auth checks, fixed search_path and explicit execute grants.

## Proposed RPC surface (final signatures require migration-history reconciliation)

- `start_studyspace_verified_game(p_game_key, p_client_request_id, p_protocol_version)`
- `record_studyspace_game_action(p_session_id, p_action_index, p_action)` (only for sequential action games)
- `submit_studyspace_verified_game(p_session_id, p_final_payload, p_duration_seconds, p_client_request_id)`
- `get_studyspace_game_session_status(p_session_id)`
- `get_studyspace_daily_challenge(p_activity_date)`

The existing single-answer RPC and The Rescue server-managed letter action may be retained as compatibility adapters if their current implementation passes the same security contract. Do not repurpose any legacy client-score RPC.

## Verification matrix

- unauthenticated start/submit rejected
- inactive learner rejected
- cross-learner session access rejected
- practice results cannot create XP
- unapproved, retired, inactive, age-ineligible or missing-answer-key content cannot start verified play
- answer key never appears in client payload or exposed schema
- altered client score has no effect
- altered duration cannot improve score
- invalid action order/count rejected
- duplicate start and submit are idempotent
- expired session cannot earn XP
- concurrent submissions cannot exceed daily cap or double-award XP
- all writes are transactionally consistent
- leaderboard visibility still requires separate eligible consent
- rate limits and audit events remain active

## Release boundary

This document and its branch are not a production migration. No SQL execution, migration application, Edge Function deployment, production data changes, merge or release is authorised by this design.


## Student source-package key mapping

The imported Student game package uses display/runtime keys that differ from the existing Supabase catalogue. The Student branch now carries an explicit mapping; verified adapters must use these exact backend keys and must not derive them by replacing punctuation.

| Student key | Supabase key | Mode |
|---|---|---|
| `target24` | `target_24` | scored |
| `mental-math` | `mental_math_sprint` | scored |
| `sequence-runner` | `number_sequence_runner` | scored |
| `grid-match` | `grid_match` | scored |
| `the-rescue` | `the_rescue` | scored |
| `word-snap` | `word_snap` | scored |
| `context-clues` | `context_clues` | scored |
| `spelling-bee` | `spelling_bee` | scored |
| `time-anchor` | `time_anchor` | scored |
| `who-am-i` | `who_am_i` | scored |
| `memory-match` | `memory_match` | scored |
| `science-sorter` | `science_sorter` | scored |
| `charades` | `digital_charades` | local_only |
| `taboo` | `taboo_trivia` | local_only |

## Implementation boundary after Student practice integration

The Student Games page now launches the 14 source-package games as local practice. Its active hub and game shell do not import or call the legacy client-score queue. Practice results are local display results only and do not enter the XP ledger, badge evaluator, streaks or leaderboards. The old StudentGamesPage/result-queue files remain in the repository as legacy code but are not the active Games route.

The client feature defaults are `practice=true`, `verified=false`, and `posthog=false`. The analytics bridge is an optional no-op unless a configured PostHog browser instance and explicit enablement exist. This does not create or alter a live PostHog flag.

**Verified mode is not yet enabled for the imported game components.** The current backend migration proves a secure single-answer submission path and a server-managed letter-guess path for The Rescue. That is not sufficient evidence that every imported multi-round mechanic (for example, memory moves, timed sequences, grid placements, word construction, sorting and timeline placement) is independently validated server-side. Each scored game needs a game-specific action/answer contract and tamper tests before its verified availability can be enabled. Do not seed content or turn on verified mode as part of the practice rollout.

The existing Monitor Game Content Governance page and educator-review migrations remain the approval workflow. Approval of a question bank alone does not certify a client mechanic as secure; both content approval and a server-side scoring protocol are required.

## Verification state

The Student source files and static contract tests have been committed to the feature branch. A local Student test/typecheck/build run has not yet been performed in this environment, and the Student repository has no observed push-triggered workflow run for the latest commit. The Monitor branch has not received a new SQL migration. Production database state, deployment and feature flags remain untouched.
