# Study Space — Secure game content and educator approval contract

**Status:** Release-blocking security and governance contract  
**Applies to:** scored games, question content, answer validation, educator review and publication

## 1. Immediate containment

The previous 60-question starter bank was committed to a public repository with answer material. Treat all of those prompts and answers as compromised, including content in Git history. They are retired. Do not reuse, import, republish or award XP from them.

Until fresh content has passed educator review and is provisioned privately:
- scored games remain unavailable to learners;
- local-only activities may remain playable without scored submissions or XP;
- existing XP history, event keys, idempotency rules, daily cap and level formula remain unchanged;
- no client-side score, XP, badge or rank writes are permitted.

## 2. Data separation and scoring

The public game catalogue contains safe game metadata only. The learner-facing question table contains challenge prompts and non-sensitive metadata. It must never contain an answer, accepted-answer variant, marking rubric that reveals the answer, or a deterministic answer hash that can be brute-forced.

Answer keys belong only in `private.studyspace_game_answer_keys`. PUBLIC, anon and authenticated receive no table privileges. The Student client must never receive answer material through catalogue, start, guess, submit, logs, errors, client bundles, offline IndexedDB or educator-facing documents.

The Monitor administration path may submit a new answer key to the restricted server function. That function does not return key material and requires an active MFA-verified administrator. Scoring and letter validation read the private store server-side.

The server issues learner-owned sessions and calculates scores. XP is written only to the existing `student_xp_events` ledger with the existing event-key/idempotency protections and daily cap. Preserve the existing level formula:
`floor(sqrt(max(total_xp, 0) / 100)) + 1`.

## 3. Educator review and publication

Each new question must record:
- game, subject, skill, language, difficulty and learning prompt;
- minimum and maximum learner age;
- source/reference and attribution or licence notes;
- reviewer full name, professional role, affiliation, subject expertise and age-range coverage;
- credential and affiliation verification evidence, verifier and timestamp;
- item-level factual accuracy, clarity, language, age appropriateness, difficulty fit, source quality, accessibility and corrections;
- review evidence reference, reviewer recommendation and recorded decision;
- approving administrator and publication timestamp.

A reviewer can recommend approve, revise or reject. A reviewer cannot publish directly. Only an active MFA-verified Study Space administrator can record the final outcome. Publication requires a verified reviewer whose subject and age-range competence match the item, a complete review record and a private answer key.

Approved content must not be edited in place. Corrections to an approved item must be handled as a new draft and reviewed before publication. Rejected and retired items cannot be served to learners.

## 4. Monitor workflow

The Founder-only Game Content workspace must support:
- creating prompt-only drafts and submitting answer keys through the restricted server function;
- recording and verifying educator identities and their competence scope;
- submitting items for review with evidence;
- recording complete review criteria and corrections;
- approving, requesting changes, rejecting and retiring questions;
- viewing the audit trail without exposing answer keys.

The database, not only the interface, must enforce administrator MFA, reviewer verification, subject/age matching and the publication state machine.

## 5. Release gates

A release is blocked until all are true:
1. The old public bank is retired and never reused.
2. Private answer-store and server-scoring access-denial tests pass for anonymous and authenticated Student roles.
3. Automated scans prove answer keys are absent from public question schemas, student RPC responses, client bundles, offline stores and public review documents.
4. Educator review records include reviewer identity, competence scope, review criteria, corrections, evidence and an explicit recommendation.
5. Publication requires the server-side approval function and private answer key.
6. XP ledger, idempotency, daily cap and level-formula regression tests pass.
7. Student offline, privacy, responsive and accessibility tests pass.
8. The five remote-only historical migration sources are recovered from original sources, or remain explicitly documented as unrecoverable. Never fabricate historical SQL.
9. The migration chain passes isolated PostgreSQL and local Supabase validation. Production is not a test target.
10. No recurring-cost hosted environment is created without explicit approval.

## 6. Historical migration integrity

These original source files remain missing and must not be reconstructed from metadata or guessed:
- `20261128141533_student_assessment_activity_tracking.sql`
- `20261128141541_admin_read_student_practice_requests.sql`
- `20261128142458_qualify_student_activity_assignment_policy.sql`
- `20261128223111_studyspace_institution_curriculum_and_exam_library.sql`
- `20261128223121_studyspace_exam_paper_assignment_access.sql`

Keep their remote-applied versions in the reconciliation ledger. If original source is recovered, archive it without replaying it. All new changes are forward-only migrations.

## 7. Explicit non-goals

This work must not change the existing XP balance or event history, level thresholds, student authentication/session persistence, subscription rules or unrelated learning features.
