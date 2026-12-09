# Study Space current implementation and release readiness
**Snapshot:** 9 December 2026  
**Scope:** Student, Monitor and the connected Supabase production project.

This document separates what is deployed from work that is still in review or blocked by editorial, data, credentials or packaging requirements. It is not a claim that every planned feature is complete.

## Deployed and merged

- Student authentication polish is merged; the main-branch build, quality, Google integration and browser smoke checks passed.
- Monitor reading-library schema, Student reading room, chapter navigation, bookmarks, progress sync and account-separated offline manuscript cache are merged.
- Comprehension prompt/answer infrastructure is deployed. Student submits answers through the server RPC; private answer keys are not included in learner queries. Reading practice does not award game XP.
- Tutor live-session focus behaviour, referral QR generation/scanning, annual-award profile display and opt-in public learner profile sharing are merged.
- Annual school-award tables, account-bound single-use redemption, schedule and prize policy are deployed.
- The per-learner cumulative 50% verified-game-XP settlement function and ledger tables are deployed. It uses floor(cumulative raw verified game XP / 2) and credits only the difference from the prior settlement; no learner-to-learner pooling.
- Monitor school-directory schema now includes postal address, telephone and mobile phone fields. The EMIS importer retains those source fields when present.
- The encrypted backup workflow has been hardened and pinned to age v1.4.0, including SHA-256 verification for the downloaded release.

## Current production data

Read-only checks on 9 December 2026 returned:

| Item | Current state |
|---|---:|
| Original books | 4 |
| Chapters | 12 |
| Chapter comprehension questions | 24 |
| Published books | 0 |
| Annual school awards generated | 0 |
| Institution records | 397 |
| School-category records | 357 |
| Verified school records | 2 |
| Game catalogue entries | 14 |
| Approved game question records | 0 |
| Game sessions | 0 |
| Verified raw game-XP events | 0 |
| Game-XP settlements | 0 |

The four English manuscripts are in editorial review, not published. They contain 24 questions across 12 chapters; they do not yet meet the planned six-question-per-chapter publication gate. No unreviewed manuscript should be published to learners.

## Annual school awards: schedule and blocker

- The production cron job is installed. It runs at 22:05 UTC on 19–30 December, which corresponds to 00:05 Eswatini time on 20–31 December.
- It uses the official XP snapshot cutoff at 23:59:59 Eswatini time on 19 December.
- The agreed top-five prize schedule is in the deployed database functions.
- Generation remains gated until all 993 official EMIS school records are imported and verified. The current directory has 357 school-category records and only 2 verified. The 2023/2024 register does not prove each institution is still operating today.
- No award has been generated or redeemed.

## Remaining implementation and release work

### Original literature generation
- The target remains 50 long English novels, 20 short English novels, 30 English primary stories and 10 original siSwati works across ten genres.
- The live production library currently contains only four English manuscripts, all in review.
- Gemini Free Tier-only generation, collection tracking and the mandatory siSwati language-review gate remain in open Monitor PR #107. The branch conflicts with current main and its latest head has no recorded PR workflow run.
- Monitor PR #104 contains answer-key editorial tooling and a stronger publication gate. Its prior checks passed on an older base, but the branch has diverged from current main and conflicts. PRs #104 and #107 need to be reconciled into one reviewed implementation.
- The Student PR #114 is closed as superseded by the current main implementation. Student PR #122 is merged; its regression tests cover learner-safe prompts, private answer-key exclusion, secure server marking, offline restrictions, XP separation and accessibility focus states.
- The generator branch was aligned to six questions per chapter, matching the publication gate in PR #104. This change has not been merged or deployed. Before publication, reconcile the migrations and editor against current main, then validate the full pipeline. The target is six reviewed questions per chapter.

### Games
- The 14 games remain local practice until each game has its own server-side validation contract and tamper tests, and approved question content exists.
- The 50% cumulative XP settlement is deployed but currently has no raw events or settlements because no verified game sessions are active.

### School directory
- Import and verify the complete 993-row official register, preserving published contact fields and source provenance. Keep unknown fields blank.
- Verify present-day operating status with current authoritative sources before treating the list as a live directory or allowing awards to run.

### Cross-platform apps
- Android APK and Windows EXE distribution are not implemented. Existing PRs #90 (Monitor) and #103 (Student) are preparation/documentation only. Build, signing, update, offline and account-security workflows still need implementation and testing.

### Backup and disaster recovery
- The age v1.4.0 hardening change merged in Monitor PR #115. Monitor main deployment after PR #116 passed on 9 December.
- The earlier backup run failed credential validation. The repository still needs the correct Session Pooler connection URI and service-role key configured through GitHub Actions secrets, plus the age v1.4.0 public recipient. Never put the private age identity in GitHub or chat.
- After credentials are set, run a new encrypted backup and complete a real restore drill before calling disaster recovery ready.

### Visual assets
- Continue using the existing icon set. The 167-icon replacement package has not yet been received. Monitor PR #105's shared palette/font changes remain unmerged because the branch conflicts with main and its recorded checks failed.

## Safe release rule

Student PR #122 is merged and the post-merge quality, build, GitHub Pages deployment and browser-smoke workflows passed. Monitor PRs #104, #105 and #107 remain unmerged and have been annotated with their integration blockers. Do not merge conflicting or failing PRs, apply unreviewed migrations, publish manuscripts without editorial review, enable unvalidated game scoring, generate awards before directory verification, or claim APK/EXE delivery before reproducible builds and installation tests pass.
