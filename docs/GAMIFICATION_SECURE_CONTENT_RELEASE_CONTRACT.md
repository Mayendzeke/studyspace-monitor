# Gamification secure content and educator approval contract

Status: release-blocking design contract  
Owner: Study Space  
Applies to: scored games, question content, answer validation, educator review and publication

## Immediate containment

The Phase 1 starter bank previously committed to a public repository is retired. Treat every answer and prompt in that bank as public, including content present in Git history. Do not reuse those items as secure assessment material. Do not award XP from that bank after the containment migration is applied.

Until a fresh bank has passed educator review and has been provisioned privately:
- scored catalogue entries must remain unavailable to learners;
- local-only pass-and-play activities may remain available, with no score, XP or learner submission;
- existing XP history, XP ledger, event keys, idempotency rules and level formula remain unchanged;
- no client-side score, XP, badge or rank writes are permitted.

## Required data separation

The public/student-readable catalogue contains only:
- stable game key, title, description and icon key;
- subject, skill, language, difficulty label and age-band display metadata;
- active/publication status and content version.

The learner-facing question table contains only the challenge payload and non-sensitive display metadata. It must not contain an answer, accepted-answer variant, marking rubric that reveals the answer, or a deterministic answer hash that can be brute-forced.

The private answer store belongs in a non-exposed PostgreSQL schema. Revoke schema/table access from PUBLIC, anon and authenticated. Only narrowly scoped server-side scoring functions may read it. Never return private answer material through a catalogue/start/submit RPC, logs, error messages, client bundles, offline IndexedDB or educator-facing public repository files.

The server must issue learner-owned sessions and calculate scores. XP awards must be inserted into the existing `student_xp_events` ledger with the existing event key/idempotency protections and daily cap. Keep the existing level formula: `floor(sqrt(max(total_xp, 0) / 100)) + 1`.

## Educator review workflow

Every content version must have:
- content owner and source/attribution;
- subject, skill, language, minimum age and maximum age;
- difficulty (Foundation, Developing or Advanced) and learning objective;
- reviewer full name, professional role/qualification, institution and subjects/age groups taught;
- review timestamp and reviewer identity evidence;
- item-level corrections and factual/answer-key corrections;
- decision: pending, approved, approved_with_changes or rejected;
- publication decision, approver and publication timestamp;
- immutable version reference and audit trail.

A reviewer may recommend corrections but cannot publish directly. A Study Space content administrator records the decision after review. Any content edit after approval creates a new version and returns it to pending. Rejected or superseded versions cannot be served to learners.

## Student experience requirements

- Browse by subject and skill, not only by game title.
- Show difficulty on each actual round. If difficulty is not recorded for that item, show “Not yet rated”; do not invent a level.
- Show progress using verified outcomes from the server: rounds completed, accuracy, XP awarded and next-level progress. Clearly distinguish pending offline submissions from verified results.
- Preserve Study Space glass styling, accessible contrast, touch targets, keyboard focus and reduced-motion support at 320px and above.
- Do not show unavailable scored games as playable. Explain that reviewed rounds are being prepared without implying an educator has approved them.

## Release gates

A release is blocked until all are true:
1. Retired public bank is not served and its answer material is not used again.
2. Private answer schema and server-only scoring path pass anonymous/authenticated access-denial tests.
3. Automated scans prove answer keys are absent from public migrations, docs, client source, bundles, offline stores and logs.
4. Educator review records contain reviewer identity, subject, age range, corrections and explicit publication decision.
5. XP ledger and level formula regression tests pass; replayed submissions cannot double-award XP.
6. Student responsive, accessibility, offline and privacy tests pass.
7. The five remote-only historical migration source files are recovered from original sources, or remain explicitly documented as unrecoverable without fabricating SQL.
8. Migration chain is validated in an isolated environment. Production is not a test target.
9. Hosted validation uses an existing no-cost isolated environment or a cost-approved branch. No recurring-cost resource may be created without explicit approval.

## Historical migration integrity

The following original sources remain missing and must not be fabricated:
- `20261128141533_student_assessment_activity_tracking.sql`
- `20261128141541_admin_read_student_practice_requests.sql`
- `20261128142458_qualify_student_activity_assignment_policy.sql`
- `20261128223111_studyspace_institution_curriculum_and_exam_library.sql`
- `20261128223121_studyspace_exam_paper_assignment_access.sql`

Keep their remote-applied versions in the reconciliation ledger. If original source is recovered, archive it without replaying it. Any new schema change must be forward-only and use a fresh migration generated by the Supabase CLI.

## Explicit non-goals

This work must not change the existing XP balance, XP event history, level thresholds, student authentication/session persistence, subscription rules or unrelated learning features.
