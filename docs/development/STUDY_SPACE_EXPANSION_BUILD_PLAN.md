# Study Space Expansion Build Plan

Status: implementation kickoff
Branch: `feature/phase1-reading-library-foundation`

## Protected baseline
- Supabase authentication, authorization, RLS, existing student records, subscriptions, referral claims, XP ledger, classroom sessions, and offline student data are protected.
- Extend existing contracts; do not duplicate identity, XP, subscription, referral, school, or classroom systems.
- No service-role keys or privileged credentials in browser code.
- No production deployment or schema mutation is implied by this planning document.

## Confirmed product requirements

### 1. Reading library: 110 original works
- Main English collection: 50 long novels, 20 short novels, 30 primary-level children's stories.
- Additional siSwati collection: 10 original, substantial books, each in a different genre. These are additional to the 100 English works, bringing the initial target to 110 works.
- The ten siSwati books must be full, carefully developed literary works, not short summaries, lightly expanded outlines, or direct machine translations. Each must have a coherent plot or teaching structure, well-developed characters where applicable, meaningful chapters, strong editing, and a satisfying conclusion.
- Use ten distinct genres across the siSwati titles: adventure; mystery/detective; historical fiction; fantasy; science fiction; folklore-inspired original fiction; environmental/ecological fiction; family and social realism; inspirational/biographical fiction; and educational travel/geography. Each title must have its own genre identity rather than blending all ten into one generic format.
- The siSwati collection should reflect Eswatini and wider siSwati-speaking communities respectfully, including authentic language, place and cultural context where appropriate. Avoid stereotypes, fabricated claims presented as cultural facts, and careless use of cultural traditions.
- Write in clear, natural siSwati suitable for the intended reading stage. Each manuscript requires language review by a competent siSwati editor/reviewer before publication. Maintain consistent orthography, terminology and character/place naming; include a learner glossary for useful advanced vocabulary where appropriate.
- Each siSwati work carries education-stage/grade eligibility, age suitability, genre, synopsis, language, learning outcomes, estimated reading time, authoring provenance, review state, and publication state. Do not assume all siSwati books are primary-level; assign levels based on the actual manuscript.
- English collection genres: adventure, mystery, historical fiction, age-appropriate romance, fantasy, science fiction, biography, inspirational, African/Eswatini literature, history, geography, natural and environmental science, technology/AI, economics, entrepreneurship, health literacy, civic/world affairs, and life skills.
- Educational themes may include life lessons, science, geography, history and age-appropriate world events (including public-health events such as COVID-19), handled accurately and sensitively.
- Every work must be original. Do not reproduce copyrighted novels or create misleading adaptations of real events.
- Every work is persisted with stable IDs and versioning. Generate once, review, approve, publish; never regenerate the manuscript on each read.
- In-app reader: chapters, progress, bookmarks, adjustable typography, accessible controls, and downloadable offline copies.
- All learners can access age-appropriate published works; primary learners only receive content approved for their own education level. Enforce eligibility in data access, not only by hiding cards in the UI.
- Target inventory is 50 + 20 + 30 + 10. Do not label the collection complete until all 110 works are fully authored, reviewed, approved and published.

### 2. Games and fair XP conversion
- Preserve the 14-game catalogue and the existing distinction between local-only practice and verified, server-scored play.
- Local practice, party games and offline-only activities must never create official XP, badges, streak credit or leaderboard entries.
- For verified games, aggregate each learner's eligible raw game XP in a dedicated ledger. The official game XP contribution is the cumulative eligible game XP divided by two (50%); credit only the newly earned difference from the previously settled cumulative total.
- Apply the conversion per learner, not across the whole student population. Never pool one learner's raw game XP with another learner's.
- Preserve fractions across settlements (for example, cumulative raw game XP of 1 credits 0; cumulative 2 credits 1) so repeated rounding does not disadvantage learners.
- Use server-side transactions, unique event keys and idempotent settlement. The browser must never calculate or submit the official XP amount.
- Keep existing daily caps, account eligibility, verified answer validation, badge evaluation and XP ledger integrity. Document how the 50% conversion interacts with existing caps before migration.
- Do not enable verified play for imported game mechanics until each mechanic has a game-specific server validation contract and tamper tests. Approved content alone does not prove secure scoring.

### 3. Tutor-session focus mode
- A learner's assigned session in live status activates focus mode.
- Fade/disable entertainment surfaces and show a respectful explanation that entertainment returns after the session.
- Preserve classroom, notes, lesson guides, homework and other session-related academic tools.
- Ended/cancelled sessions release focus mode. Scheduled sessions do not lock entertainment before their actual start/live transition.
- Synchronise session state across open devices and recover correctly after reconnect/reload.
- Server/session truth is authoritative; do not rely on a client-only timer.

### 4. Eswatini school directory
- Use authoritative EMIS/Ministry sources and record source, source date, import date and verification state.
- Include primary, junior secondary, senior secondary/high schools, combined, government and private institutions where available.
- Store names, school type, education levels, region/locality, coordinates/address and public contact details when published.
- Missing contacts remain null. Do not fabricate data.
- Normalize/deduplicate schools and provide a review queue for uncertain matches.
- Current existing EMIS fetch function references a 2024 PDF; verify current source/version and parse/import results before claiming directory completeness. Fetching a PDF is not the same as importing its records.

### 5. Downloadable apps
- Preserve the existing Vite/PWA and Dexie offline-first web app.
- Produce Android APK and Windows EXE desktop builds with reproducible CI artifacts.
- Share the same account and cloud records; local downloads and reading progress queue for safe sync.
- Explicitly distinguish offline-capable cached features from cloud-only features.
- Protect auth tokens, local account separation, logout cleanup, update delivery and conflict resolution.
- Packaging is not complete until install, launch, offline, reconnect/sync and update smoke tests pass on real target platforms.

### 6. Referral QR and surprise rewards
- Reuse the existing referral code, claim RPC and reward ledger. Do not create a parallel referral system.
- Add QR representation for the existing unique referral URL/code, with manual entry fallback and scanning at signup or in-app.
- Four reward categories are configurable in Monitor: subscription access time, XP, special bonus, and other configured promotional reward.
- Draw only from active eligible reward rules; use server-side secure randomness, idempotent issuance, audit records, expiry/eligibility constraints and anti-self-referral/duplicate-account controls.
- Show the actual reward and status to the student; never promise a reward before the server confirms issuance.

### 7. Annual school awards — confirmed rules
- Award event date: 20 December each year.
- Rank eligible learners separately within each school using the official XP ledger and a published cutoff/snapshot rule.
- 1st: 6 months complimentary access + 50 XP.
- 2nd: 3 months complimentary access + 50 XP.
- 3rd: 1 month complimentary access + 50 XP.
- 4th: 50 XP only.
- 5th: 100 XP only.
- Generate unique redemption code and QR for each award; bind it to one learner account and one award event. Verify signed-in learner identity before redemption. Tokens must be single-use, non-transferable, expiry-bound and auditable.
- Apply subscription time and XP exactly once through existing subscription/XP mechanisms; use idempotency keys and immutable award ledger.
- Preserve award year, school, rank, award type and redemption state.

### 8. Student profile and discovery
- Show current XP, school or occupation, profile image/name and earned major awards with year and accessible achievement icon.
- Reuse the same compact profile card in People You May Know.
- Apply privacy/guardian settings and visibility consent. Do not expose private profile details, exact location, contact information or sensitive learner information.
- XP and awards displayed must come from trusted persisted records, not client-submitted values.

## Delivery sequence
1. Reading library data contract, Monitor authoring/review/publishing, student reader and offline caching; author and review the 10 substantial siSwati books as a distinct language collection within the 110-work target.
2. Tutor-session focus mode with realtime/reconnect coverage.
3. EMIS school import, normalization, review and completeness reporting.
4. APK/EXE packaging and device smoke tests.
5. Referral QR/scanner and four-category reward configuration.
6. Annual awards, single-account redemption, profile achievements and discovery cards.

## Release gates
- Follow `STUDYSPACE_DEVELOPMENT_STANDARD.md`.
- Add migrations with least-privilege RLS, tests and rollback notes; no broad public read/write policies.
- Preserve existing auth, subscription, referral and classroom flows.
- Run typecheck, tests and production build for every affected repository.
- Test desktop/mobile, light/dark, reduced motion, offline/online and role/grade eligibility.
- Do not merge or deploy until checks pass and the PR documents any unverified external data.
