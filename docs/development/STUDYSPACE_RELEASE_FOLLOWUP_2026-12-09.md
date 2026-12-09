# Study Space release follow-up — 9 December 2026

This is an addendum to STUDYSPACE_RELEASE_READINESS_2026-12-09.md. It records the latest GitHub verification after Student PR #122 was merged.

## Verified release status

- Student PR #122 is merged. Its post-merge main-branch workflows all passed: Student browser smoke, GitHub Pages deployment, build and quality gate.
- Monitor main deployment after the readiness-document update completed successfully.
- Monitor PR #104 has passing build, validation and Monitor-quality checks on its own head, but GitHub reports a merge conflict against current main. It is not safe to merge until reconciled.
- Monitor PR #107 has no full CI result recorded on its latest head and conflicts with current main. Preserve its Gemini Free Tier-only generator, 50/20/30 collection metadata and siSwati review gate; consolidate with #104 on a fresh branch from current main.
- Monitor PR #105 has failing build, validation and Monitor-quality checks and conflicts with current main. Do not merge until fixed and all required checks pass.
- Explicit integration instructions and no-merge-until-green guidance were posted to Monitor PRs #104, #105 and #107.
- Student PR #103 and Monitor PR #90 are cross-platform preparation documents, not installable APK/EXE deliverables. Open dependency PRs require individual compatibility review; do not batch-merge them.

## Work that remains

1. Reconcile #104 and #107 into one feature branch from current main; resolve shared editor/edge-function changes, keep exactly six questions per chapter, preserve private answer keys, draft-only generation and the siSwati reviewer gate, validate migration ordering, and run full CI before merging.
2. Repair #105 on current main and rerun visual design, contrast, typography, build and validation checks before merging.
3. Create and editorially review the planned 100 English works and 10 original siSwati works. Production currently has four English manuscripts in review and none published.
4. Import and verify the official 993-school register. Production currently has 357 school-category records and only two verified. Establish current operating status before using the directory for awards.
5. Implement server-side game scoring validation and tamper tests before enabling XP. The existing 50% cumulative settlement logic is deployed but has no verified events or settlements.
6. Implement reproducible Android APK and Windows EXE builds, installation tests, secure update handling and offline/account-sync validation.
7. Configure backup credentials as repository secrets and complete a successful encrypted backup plus real restore drill.
8. Keep current icons until the 167-icon package is received.

## Release safety

Do not force-merge conflicting branches, merge failing checks, apply unreviewed migrations, publish unreviewed manuscripts, enable unvalidated scoring, generate school awards before school verification, or claim APK/EXE delivery before reproducible builds and installation tests pass. The successful current deployments do not mean these separate workstreams are complete.
