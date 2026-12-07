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
