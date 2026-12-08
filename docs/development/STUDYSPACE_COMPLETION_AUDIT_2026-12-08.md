# Study Space Completion Audit — 8 December 2026

This is a read-only implementation and production-data snapshot. It does not apply migrations, change live records, deploy code or alter access controls. The production findings below remain a snapshot of the live system; a later section records additional draft-branch work that is not deployed.

## Verified healthy foundations

- Supabase project `studyspace-core` (`tibcoottzstnqkfpwabk`) reported `ACTIVE_HEALTHY` on 8 December 2026.
- Public tables returned by the Supabase schema inventory had RLS enabled.
- The live migration history includes the core academic, referral, Monitor operations and game foundations through version `20261205222919`. The game badge-response wrapper in draft PR #91 is not applied.
- Student authentication experience polish was merged as commit `5076528473b015d399d539ce34a76e0c547aa168`. The resulting Student main-branch build, quality gate, browser smoke and GitHub Pages deployment all completed successfully on 8 December 2026.
- The existing 7-day trial, student PWA/offline architecture, classroom sessions, content governance, referral code claims, gamification foundations and Monitor operational workspaces are present in source/database.

## Confirmed unfinished work

### Reading library

- The live `literature_text_registry` contains 113 curriculum/set-text reference records. This is not a manuscript library and must not be counted as the requested original books.
- No dedicated 110-work story/novel manuscript and chapter registry, reader workflow or offline novel cache was found in the inspected application/database.
- `learner_study_packs` and `learning_material_review_queue` each had zero live rows at the time of this snapshot. This does not prove the feature code is absent; it means a real generated-and-reviewed content item was not evidenced by the database snapshot.
- Required inventory remains 50 long English novels, 20 short English novels, 30 primary English stories and 10 substantial original siSwati books in ten distinct genres. The ten siSwati works need competent language review before publication.

### Games and XP

- The live catalogue contains 14 game definitions, but `studyspace_game_questions` and `studyspace_game_sessions` each contained zero rows.
- The current Games integration contract keeps imported game mechanics in local practice. Verified/scored play must remain disabled until every mechanic has a game-specific server validation contract and tamper tests.
- Local practice must not award official XP, badges, streak credit or leaderboard entries.
- The agreed official game XP rule is per learner: aggregate that learner's eligible raw verified game XP, divide the cumulative total by two, and credit only the newly earned difference. Preserve half-point fractions across settlements; never pool learners together. This policy is recorded in the expansion contract but is not yet implemented in the live scoring path.
- Draft PRs #91 (Monitor SQL wrapper) and #104 (Student legacy queue/result path) are not approved for merge. They need an architecture review against the currently active practice-only Games route and the agreed 50% cumulative XP settlement rule.

### Eswatini school directory

- The live `studyspace_institutions` table contained 397 institution records.
- The school-category breakdown was 301 primary schools needing review, 1 verified primary school, 54 secondary schools needing review and 1 verified secondary school. That is 357 school-category records, of which 355 were marked `needs_review`.
- The remaining records were higher-education/other institution categories.
- The Monitor importer is designed around the official EMIS 2023/2024 baseline of 993 school names and refuses to claim a complete import unless all 993 unique rows parse. The current live record count does not demonstrate a complete EMIS import.
- The official EMIS PDF includes postal-address, telephone and cell-phone columns for many school records, but the current Monitor importer keeps only name, school code, region, town, level and public/private indicator. The live institution schema has no dedicated postal-address, telephone or mobile-phone columns. Add those fields to the schema/import and retain values where the source provides them; missing public details must remain blank rather than invented.
- The 2023/2024 EMIS file verifies names and classifications for that source period, not whether every institution is still operating today. Current status and contact information require dated verification.

### Referral QR and rewards

- The existing student referral page supports personal codes, share links and manual code entry, and reads server-issued referral rewards.
- The inspected page does not yet show a QR code or provide an in-app QR scanner.
- Live data at the audit time contained 4 referral codes, 0 referral claims and 0 issued referral rewards. This is a usage snapshot, not proof that the referral RPCs are unavailable.
- The reward display currently recognises access-days and XP reward records. Confirm the intended four reward categories against the server reward rules before expanding the UI.

### Annual school awards and student profiles

- No annual per-school top-five award ledger, 20 December award scheduler, account-bound redemption token/QR or automatic subscription/XP award application was found in the inspected live schema.
- The current profile engagement card shows streak information; it does not yet demonstrate the requested annual award shelf with year, icon and award styling.
- People You May Know cards do not yet demonstrate the complete requested XP/award profile treatment.

### Tutor-session focus mode

- Student and Monitor classroom session flows exist, including live status and realtime updates.
- The inspected Student session flow does not yet implement the requested entertainment fade/lock and restoration behaviour based on authoritative live-session status.

### APK and Windows EXE

- The existing web/PWA delivery remains in place.
- The open distribution PRs are documentation preparation only. The inspected package manifests do not include native Android or Windows packaging dependencies, and no completed installable APK/EXE release artifacts were evidenced.
- Native packaging remains unfinished; do not describe the PWA as an APK or EXE.

### Monitor operations and backup

- The 5 December Monitor readiness record still requires Founder-side credentials for platform telemetry, GitHub deployment controls and encrypted backup/restore verification, plus real staff-role and academic end-to-end acceptance.
- The 7 December scheduled database-backup workflow failed at **Validate backup credentials**. This is an operator credential/configuration blocker; rerunning without correcting the missing/invalid configuration will not complete disaster-recovery readiness.
- No live restore drill was evidenced. A successful backup job alone would not prove recoverability.

## Work completed during this audit

- Merged the CSS-only Student authentication polish PR #107 after its build, quality, Google integration and browser-smoke checks passed. The subsequent main-branch build, quality gate, browser smoke and Pages deployment all passed.
- Updated the reading-library scope in draft PRs #93 and #108 to include 110 works, including ten substantial original siSwati books.
- Recorded the agreed per-learner 50% cumulative verified-game-XP conversion rule in the expansion implementation contracts.
- No production database, RLS policy, live learner record, subscription, referral reward, classroom session or production deployment configuration was changed by this audit.

## Draft-branch progress after the production snapshot — not deployed

The following work has since been added to draft PR #93 (Monitor) and draft PR #108 (Student). It is implementation code, not a production release.

### Reading library and tutor focus
- Monitor now has the original-book schema, chapter editor, grade/age/language/genre metadata, editorial approval/publication gates, immutable manuscript snapshots and revision-history view.
- Student now has the Reading Library reader, chapter navigation, text-size controls, bookmarks, reading progress and account-separated IndexedDB offline caching.
- Student now detects the authoritative live tutor-session state and applies the agreed entertainment focus lock, while keeping academic/session tools available and restoring access when the live state ends.
- The 110 requested manuscripts have **not** yet been authored, reviewed or published. The siSwati works still require competent language review.

### Games and verified XP
- The existing 14 local-practice games remain playable without official XP.
- Monitor now has a pending server-side settlement migration that calculates each learner's credited game XP as the difference in floor(cumulative verified raw game XP / 2). It preserves half-point remainders and does not pool learners.
- Verified/scored games remain disabled until approved question content and game-specific validation/tamper tests exist. The migration is not live.

### School directory
- The Monitor importer now retains postal address, telephone and mobile/cell-phone values where the EMIS PDF provides them, and searches those fields.
- The additive contact-field migration is pending. No 993-row import has been run against production.
- The source is still the 2023/2024 EMIS register; it does not confirm present-day operating status.

### Referral QR, annual awards and profile privacy
- Student now generates referral QR codes locally and can scan them in-app on browsers that support BarcodeDetector; manual code entry remains available.
- Annual awards now have a pending Monitor migration and admin console: scheduled 20 December generation, 19 December Eswatini XP cutoff, top five per school, the agreed prize schedule, account-bound 20-character QR codes, seven-day token expiry, 31 January award expiry and single-use redemption.
- The award generator deliberately blocks until all 993 EMIS records are source-verified. The cron job retries during 20–31 December Eswatini time; current school operational status remains unconfirmed.
- Student profile now has an annual-awards shelf. People You May Know can show avatar, institution, XP and award badges only after the learner explicitly enables public profile sharing; sharing is off by default and can be disabled.
- Award, privacy and avatar-storage changes are pending migrations. No award has been generated or redeemed in production.

### Release state
- Monitor PR #93 and Student PR #108 remain **draft**. The four Monitor SQL migrations are pending; they have not been applied to live Supabase.
- No production data, subscription, XP ledger, referral record, RLS policy or deployment was changed by this branch work.
- APK/EXE packaging remains unimplemented.
- Monitor backup credential validation and a real restore drill remain outstanding.
- The 167-icon collection has not been received; current icons remain in use.

## Release order

1. Implement the original-book manuscript model, Monitor author/review/publish workflow, grade/language eligibility and Student reader/offline cache. Author and language-review the ten siSwati works.
2. Complete game-specific server validation and the per-learner 50% cumulative XP settlement before enabling verified game rewards.
3. Implement authoritative live-session focus mode.
4. Reconcile and complete the 993-entry EMIS import, add public contact fields, deduplicate and verify current operating status.
5. Implement referral QR generation/scanning on the existing referral contracts and confirm all four server-configured reward categories.
6. Implement annual school awards, cutoff/ranking snapshots, single-account QR redemption and profile achievement display.
7. Build and test APK/EXE distribution while preserving the PWA.
8. Complete Founder credential configuration, backup verification/restore drill, staff isolation tests and real-account academic acceptance.

## Safety and release decision

The live backend was healthy and the inspected public tables had RLS enabled at audit time. This is not a full security certification. Do not merge or deploy unfinished workflows merely to clear the backlog. Each feature requires source review, regression/security tests, migration review, role/grade/privacy tests and a verified release. External credentials, qualified siSwati language review, school-status confirmation and live operator acceptance cannot be fabricated by code changes.
