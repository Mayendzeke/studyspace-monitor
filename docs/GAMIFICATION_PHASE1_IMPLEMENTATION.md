# Gamification Phase 1 — Backend Implementation Status

Branch: `feature/gamification-private-answer-store`
PR: https://github.com/Mayendzeke/studyspace-monitor/pull/81 (merged into main)
Superseded draft: PR #78 (closed)
Student companion: https://github.com/Mayendzeke/planner/pull/88

## Implemented

- Private, RLS-protected learner/action-scoped fixed-window rate limits for game starts, letter guesses, submissions, progress reads, badge reads and leaderboard reads.
- Transaction-level advisory locks serialize rate-limit counters and the daily game-XP cap.
- Server-owned badge definitions and idempotent badge awards based on the existing XP ledger and Africa/Mbabane activity dates.
- Opt-in leaderboard, hidden by default, with separate guardian consent for minors and privacy-safe public fields.
- A 14-entry catalogue: 12 scored game types and two local-only activities.
- Server-issued learner-owned sessions, answer validation and score/XP calculation. The browser cannot read answer keys or write scores/XP.
- Private answer keys in `private.studyspace_game_answer_keys`; the public question table has no answer-key column.
- Founder/MFA-controlled educator registration, verification, evidence, item-level review, approval/revise/reject outcomes and append-only content audit in Monitor.
- The previous 60-question bank was treated as compromised and retired. No scored questions are seeded or approved in production.
- Student companion supports eleven prepared scored games offline with seven-day server-verification queueing. The Rescue has a separate local-only offline practice mode with no XP; its scored letter-guess round remains online. Digital Charades and Taboo Trivia are local-only.

## Migrations applied to live Supabase

The following seven migrations were applied successfully to project `tibcoottzstnqkfpwabk`:

- `20261205220918` — gamification rate limits
- `20261205220924` — badges and leaderboard
- `20261205220930` — leaderboard visibility read
- `20261205220935` — gamification RPC rate limits
- `20261205220941` — scored game sessions
- `20261205220948` — private answer-key and educator approval controls
- `20261205222811` — learner-safe full catalogue with age-aware educator-approval availability

The repository migration filenames now use those exact applied version prefixes, and `applied-versions.json` records them as applied. The additional availability RPC returns all 14 active game entries with a boolean status; unapproved, rejected, revision-requested or age-ineligible scored content is not marked playable, while local-only games remain available. No answer-key material is returned. The source ledger was updated so a future Supabase CLI run does not try to replay the same migrations under their former draft version numbers.

## Live database verification

- Public `studyspace_game_questions` has no `answer_key` column.
- `private.studyspace_game_answer_keys` has RLS enabled and no direct table privileges for anon, authenticated or service_role.
- Public question and session tables have RLS enabled.
- Anonymous users cannot execute game-scoring or educator-governance RPCs.
- Scoring RPCs execute server-side and read the private answer store.
- The catalogue has 14 rows. Question rows, private answer-key rows, educator reviewers and review records are all currently zero. The new learner catalogue RPC therefore reports the two local-only activities as available and all scored games as awaiting fresh review.
- Scored games must remain unavailable until fresh questions are authored, privately keyed, independently reviewed by a verified educator and approved by the Founder. No ECESWA alignment or official SiSwati content is claimed.

## CI and release boundary

- The original PostgreSQL smoke, local Supabase Auth/PostgREST integration, branch regression and Google integration workflows passed.
- After aligning migration filenames and the applied-version ledger, PostgreSQL smoke, branch regression and Google integration passed again. The refreshed local Supabase Auth/PostgREST integration run passed.
- Production was used only for the deliberate schema migration and read-only verification, not as a test fixture.
- The live Supabase project reports ACTIVE_HEALTHY. Its branch metadata separately reports MIGRATIONS_FAILED while the preview project status is ACTIVE_HEALTHY; investigate that branch status before any further migration rollout.
- A separate security advisory remains for `private.studyspace_homework_cron_tokens`: RLS is disabled. Its current explicit grants are restricted to postgres/service_role, but the advisory should be reviewed and remediated with an intentional service-role policy. It was not changed automatically.
- The Monitor implementation is merged. Its GitHub Pages deployment still requires a successful Actions deployment run; no such post-merge run is currently recorded. The Student companion PR #88 remains draft until the updated offline Rescue browser test passes. Fresh scored content and verified educator approval remain outstanding.
