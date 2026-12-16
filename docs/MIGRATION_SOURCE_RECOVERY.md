# Hosted migration source recovery

Status date: 2026-12-05  
Target: `Mayendzeke/studyspace-monitor`  
Recovery branch: `chore/recover-remote-migration-sources`

## Recovered source files

The following migration SQL files were found in the companion Student repository on `feature/phase1-gamification` and copied without modification into the Monitor migration directory:

| Version | File | Source repository blob SHA |
|---|---|---|
| 20261204212002 | `20261204212002_studyspace_referral_surprise_rewards.sql` | `38281d11b37996171eccb8f2da0a96ccdac7756d` |
| 20261204212215 | `20261204212215_studyspace_referral_access_reward_expiry_once.sql` | `9f8bd8b43ba50527b3f17058caaaa8fa856b5601` |
| 20261204212521 | `20261204212521_studyspace_secure_referral_reward_draw.sql` | `2d25595dae39978e54a66c035f8d285768577251` |

These versions were already recorded in the hosted migration history. They are now moved from `remoteApplied` to the checked-in `versions` ledger. They must not be replayed against the hosted project.

## Still missing: six original SQL sources

| Version | Hosted migration name |
|---|---|
| 20261128141533 | `student_assessment_activity_tracking` |
| 20261128141541 | `admin_read_student_practice_requests` |
| 20261128142458 | `qualify_student_activity_assignment_policy` |
| 20261128223111 | `studyspace_institution_curriculum_and_exam_library` |
| 20261128223121 | `studyspace_exam_paper_assignment_access` |
| 20261216071547 | `studyspace_google_drive_storage_vault` |

The sources were not present in the Monitor `main` tree, the gamification branch tree, the inspected feature branches, or the companion Student branch tree. The 20261216071547 source is likewise not present in the repository: the branch contained a different file named 20261216080000 with overlapping schema and function definitions, but that is not evidence of the exact SQL applied under the hosted 071547 version and has therefore not been relabelled as its historical source. The hosted Supabase migration ledger exposes version and name metadata, not the original SQL body or checksum. Therefore these five historical SQL files cannot honestly be reconstructed byte-for-byte from the evidence currently available.

## Recovery instructions

1. Search prior developer workspaces, local Git clones, exported SQL archives and GitHub Actions artifacts for the exact five filenames or their version prefixes.
2. If original SQL is recovered, compare its effects with the live schema and add it as an archived source; do not execute it again.
3. If an original source cannot be found, retain the version in `remoteApplied` and document the verified live schema separately. Any future change must use a new forward-only migration.
4. Never fabricate historical SQL or mark a reconstructed migration as the original.

## Safety and validation

- No hosted migration was applied during this recovery.
- No production schema or data was changed.
- Three recovered files are source copies from the companion repository; Supabase does not expose a stored SQL checksum, so their byte-for-byte identity with the SQL originally applied remotely is not independently verifiable.
- Five remote-only versions remain explicitly tracked in `applied-versions.json`.
