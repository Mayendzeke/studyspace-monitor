# Edge Function Authentication Configuration Review — 11 December 2026

**Status:** Internal static review of live deployed Edge Function metadata and source. Not a penetration test or security certification.

**Environment:** Supabase production project `tibcoottzstnqkfpwabk`.

## Scope and result

The live Edge Function inventory was inspected. Seven active functions currently have platform-level `verify_jwt=false`. This setting means the Supabase gateway does not perform its normal JWT verification before invoking the handler. It does **not** by itself prove that a function is publicly usable: each handler must implement its own authentication or a deliberately designed one-time/secret-token flow.

The seven functions and the source-level controls observed in the deployed versions are listed below. The review did not change any function, secret, setting, or production data.

| Function | Live version | Handler control observed | Static-review disposition |
|---|---:|---|---|
| `generate-homework` | 26 | Requires Bearer token; validates with `auth.getUser`; requires AAL2; checks active admin profile; restricts origin; validates request fields and rejects personal identifiers in generation instructions. | Privileged administrator endpoint with explicit handler authentication. Runtime negative tests still required. |
| `mia-assistant` | 78 | Requires Bearer token; validates with `auth.getUser`; checks active learner profile, date of birth/age threshold, current terms version, subscription or trial, and password-change state; restricts origin. | Learner endpoint with explicit handler authentication and eligibility gates. Runtime negative tests still required. |
| `enrol-learner` | 43 | Public registration flow; requires configured service credentials, allowed application origin, password length 10–128, terms acceptance, capacity check and per-source rate limit; creates a pending/active learner through the controlled completion RPC. | Intentionally unauthenticated registration flow. Test abuse controls, duplicate attempts, age/guardian branching and rollback. Origin checks are not an authentication boundary. |
| `process-homework-fallbacks` | 11 | Requires `x-studyspace-cron-token` of sufficient length and validates it through `verify_studyspace_homework_cron_token` before loading/claiming pending jobs. | Internal scheduled-worker endpoint using a dedicated secret-token gate. Verify secret rotation, storage, schedule configuration and replay/rate controls. |
| `complete-google-student-registration` | 4 | Requires Bearer token; validates it with `auth.getUser`; requires a verified Google email; checks that the account is a pending learner without a Student ID; applies registration rate/capacity controls before completing enrolment. | Google-authenticated onboarding endpoint. Runtime negative tests still required. |
| `guardian-consent` | 26 | Uses application-origin restriction and action-specific controls: `issue_invite` verifies Student ID/password and pending guardian status; invite access uses a high-entropy 32-byte token whose hash is stored; token is checked for expiry/revocation/redemption; consent submission uses the invite token and controlled verification RPC. | Deliberately tokenised guardian-consent flow. Test guessing resistance, expiry, one-time redemption, revocation and consent-record integrity. |
| `student-sign-in` | 23 | Public sign-in flow; requires application origin, validates Student ID format, rate-limits by identifier/source, checks active learner status, then authenticates the password through Supabase Auth and returns the session only when user ID matches the profile. | Intentionally unauthenticated sign-in endpoint. Test rate-limit effectiveness, account enumeration, timing, lockout and session handling. |

## Important interpretation

- `verify_jwt=false` is a gateway configuration fact, not a finding that all seven functions lack authentication.
- CORS/application-origin checks are useful browser controls but do not prevent non-browser callers from sending requests. They must not be counted as authentication.
- The static review found explicit handler-level identity, MFA, eligibility, password, invite-token or cron-token checks as described above. This does not prove that every branch is correct under adversarial runtime conditions.
- Do not simply switch `verify_jwt=true` on every function: public registration, password sign-in, and guardian invitation redemption are intentionally pre-session flows. A blanket change would break these user journeys.
- Conversely, do not leave the internal cron endpoint dependent on an undocumented or unrotated secret. Verify the scheduler, secret lifecycle, token-verification RPC permissions, and operational alerting.

## Required runtime tests

1. `generate-homework`: no token, malformed token, expired token, learner token, inactive admin, admin at AAL1, admin at AAL2, disallowed origin, personal identifiers in instructions, oversized/invalid request.
2. `mia-assistant`: no token, invalid/expired token, non-learner, inactive learner, under-age/malformed DOB, outdated terms, expired trial/subscription, password-change-required account, disallowed origin.
3. `enrol-learner`: no origin, foreign origin, malformed body, weak password, missing terms acceptance, repeated source attempts, capacity reached, under-18 guardian route, database/RPC failure and rollback.
4. `process-homework-fallbacks`: missing/short/wrong cron token, expired/rotated token, replay, concurrent invocations, empty queue, claim race, provider failure and bounded processing.
5. `complete-google-student-registration`: no/invalid token, unverified email, non-pending profile, existing Student ID, rate limit, capacity limit, concurrent completion and guardian-required branch.
6. `guardian-consent`: invalid/expired/revoked/redeemed token, repeated issue-invite attempt, wrong Student ID/password, adult account, altered consent payload, concurrent redemption, and verification rejection.
7. `student-sign-in`: malformed Student ID, wrong password, unknown ID, inactive/pending-guardian account, rate-limit boundaries, concurrent attempts and token/session validation.

Record results using synthetic test accounts only. Do not use real learner records for negative testing.

## Follow-up

- Confirm every deployed function's gateway setting against the repository deployment configuration so future deployments do not silently change the setting.
- Confirm the cron caller and token verification RPC are restricted to the intended worker.
- Review rate-limit table retention and cleanup, and ensure error responses do not disclose account existence unnecessarily.
- Add automated tests for the public/tokenised flows and preserve the intentional pre-session user journeys.
- Re-run the Supabase Security Advisor after any controlled change.

## Disposition

No production changes were made. This is a source-level control review only; no external penetration test, live attacker simulation, or role-based runtime test was performed.


## Focused guardian-flow review — deployed source version 26 (11 December 2026)

The live source for `guardian-consent` (version 26, `verify_jwt=false`) and `manage-guardian-verification` (version 30, `verify_jwt=true`) was retrieved and compared with the live database RPC definitions. This was a static review; no requests were submitted and no learner records were changed.

### Controls confirmed

- `guardian-consent` requires POST, an exact configured application Origin, and valid service configuration. The gateway JWT check is intentionally disabled because invite redemption is a pre-session flow.
- `issue_invite` verifies the learner's Student ID/password through Supabase Auth, then confirms the matching profile is a learner in `pending_guardian_verification`. It creates a cryptographically random 32-byte token and stores only its SHA-256 hash with a 14-day expiry.
- `get_invite` and `submit_consent` require the token format and use its hash to locate an unredeemed, unrevoked, unexpired invite. The database submission routine locks the invite and learner rows, checks age 9–17 and pending status, records consent as pending, redeems the invite, and writes an audit event. Concurrent or repeat redemption should fail through row locking and the one-time state checks; runtime confirmation remains outstanding.
- `manage-guardian-verification` requires a Bearer token validated by `auth.getUser`, AAL2, and an active admin profile before it uses service-role access. The caller identity used for approval is taken from the validated JWT, not from the request body. The approval RPC records the verified administrator and an audit event.
- The direct client EXECUTE grants for the underlying consent/approval RPCs are absent for both `anon` and `authenticated`; the Edge Functions are the intended controlled invocation paths.

### Gaps and verification items

1. **Guardian invite token is carried in a URL query parameter.** The generated link places the bearer token in `?guardian_consent=`. The Edge Function responses use `Cache-Control: no-store`, but the reviewed response headers do not set `Referrer-Policy`. A token in browser history, copied URLs, screenshots, analytics, referrer headers or support logs can expose the invitation. No evidence of an actual leak was found. Before relying on this flow, ensure the Student page immediately removes the token from the visible URL after securely capturing it, sets a strict page-level `Referrer-Policy: no-referrer`, loads no third-party scripts on the consent page, and never logs the raw token. Verify this on production with synthetic invites.
2. **Rate limiting was not evident in the retrieved `guardian-consent` handler.** Student password verification benefits from Supabase Auth controls, but invite lookup and consent submission have no explicit application-level per-token/IP throttle in this source. The token has high entropy and one-time expiry controls, so this is not equivalent to a token-guessing vulnerability; nevertheless, add bounded request throttling and alerting without locking out legitimate guardians.
3. **Leaderboard consent version path mismatch.** The live database has a separate `submit_studyspace_guardian_link_consent_v2(..., p_leaderboard_consent)` wrapper that records a distinct leaderboard choice and audit event. The deployed `guardian-consent` handler calls the base `submit_studyspace_guardian_link_consent(...)` routine, not the v2 wrapper, and its request payload does not pass a leaderboard-consent value. Therefore this deployed online guardian flow does not record the separate leaderboard-consent field through the v2 path. Confirm whether leaderboard consent is intentionally omitted from this journey; if the UI collects it, this is a data-integrity defect requiring a coordinated UI/Edge Function/RPC change and tests. Do not infer consent from general guardian consent.
4. **Origin restriction is not authentication.** This is correctly supplemented by the one-time bearer token for invite actions and by password verification for `issue_invite`. Preserve that distinction; do not treat CORS as a non-browser access barrier.
5. **Admin role granularity.** The verification handler checks active `role='admin'` plus AAL2, not a separate `guardian.manage` permission. Confirm that all active admin accounts are intended to access guardian identity and phone data and approve minor accounts. If Monitor departments should be restricted, add a specific permission gate after checking existing role assignments and UI behavior.

### Disposition

No live Edge Function, database function, grant, secret, policy, learner account or guardian record was changed. Priority next steps are (a) verify URL-token scrubbing and page security headers on the Student consent route, (b) establish whether the form presents a separate leaderboard consent control, (c) decide and test guardian-specific Monitor permissions, and (d) run synthetic negative tests for expiry, revocation, replay, concurrency, and throttling.


## Student guardian-page source cross-check (11 December 2026)

The current Student `main` source was inspected at `src/components/GuardianConsentPage.tsx` and `index.html`.

- **Token URL cleanup is not implemented in the inspected component.** It reads `guardian_consent` from `window.location.search` with `useMemo`, but does not call `history.replaceState` or otherwise remove the token from the address bar after capture.
- The inspected `index.html` has no `Referrer-Policy` meta tag or equivalent header visible in the source. Production hosting headers were not independently inspected, so the absence of a page-level meta tag is confirmed but an overriding HTTP header remains unverified.
- The guardian page displays both testimonial-marketing and leaderboard consent checkboxes and sends both booleans to the Edge Function. The Edge Function consumes the testimonial value but ignores `leaderboardConsent`, confirming the consent-recording mismatch above.
- The app's global HTML loads Google Fonts from `fonts.googleapis.com` / `fonts.gstatic.com`. This is not a script, but it is a third-party network request on the guardian route unless blocked by runtime policy. Confirm whether that disclosure is acceptable and whether self-hosting the fonts is feasible.

**Required fix before using the online guardian route for production consent:** remove the bearer token from the visible URL immediately after reading it while retaining it only in component memory for the request; set a strict `Referrer-Policy: no-referrer` response header for the Student app (or at minimum the guardian route); ensure no analytics or other third-party code receives the token; wire `leaderboardConsent` through to the v2 RPC and persist the exact boolean plus timestamp/audit event; add synthetic tests for true and false consent and for token removal. No code or production settings were changed during this review.


### Repository-to-production deployment drift confirmed

A separate read of Monitor repository `main` at `supabase/functions/guardian-consent/index.ts` confirms that the repository source already parses `leaderboardConsent` and invokes `submit_studyspace_guardian_link_consent_v2` with `p_leaderboard_consent`. The live Supabase deployment remains at version 26, whose retrieved source invokes the base RPC and does not pass that value.

**Disposition:** the immediate code correction is already present in repository `main`; do not duplicate it in another code branch. The remaining action is a controlled deployment of the current repository source to Supabase, followed by a live synthetic-consent verification proving both true and false choices are stored with the separate consent timestamp/audit event. This deployment has not been performed in this review.


## Guardian approval RPC privilege-boundary cross-check — 11 December 2026

The three live guardian RPC definitions and effective EXECUTE privileges were queried directly from the production catalog. No function or grant was changed.

| RPC | SECURITY DEFINER | Effective EXECUTE | Review |
|---|---|---|---|
| `submit_studyspace_guardian_link_consent(...)` | No | `service_role` only | Public invite submission is mediated by the Edge Function; anon/authenticated cannot call the RPC directly. |
| `activate_studyspace_minor_learner(...)` | No | `service_role` only | In-person activation is mediated by the AAL2-checked Monitor Edge Function; direct client execution is denied. |
| `approve_studyspace_guardian_link_consent(uuid,uuid)` | Yes | `service_role` only | The SECURITY DEFINER approval routine is not directly executable by anon/authenticated. The intended Edge Function validates the caller JWT, AAL2, active admin profile, and passes the validated JWT user ID as the verifier. |

All three routines use an empty fixed `search_path`. The approval routine's internal SQL checks that the supplied verifier UUID belongs to an active admin, but does not independently inspect the caller JWT or AAL2. This is acceptable only while its service-role-only EXECUTE boundary is preserved and all invocations remain behind the authenticated, AAL2-checked Edge Function. Do not grant EXECUTE to authenticated clients as a shortcut.

The in-person activation routine independently validates age 9–17 and pending status. The online submission routine independently validates age 9–17, pending status, one-time invite state, expiry and revocation. The approval routine rechecks pending status and age below 18, but does not repeat the lower age-9 bound; the submission routine already enforces that bound for the online path. If legacy or manually inserted pending guardian records can exist, add a lower-bound check to approval as defense in depth before broadening any workflow.

### Disposition

The service-role-only grants prevent direct client bypass of the Edge Function's MFA gate in the inspected production state. The remaining controls are operational: keep the service key server-side, preserve the exact grants, restrict invocation of the approval RPC to the intended Edge Function, and add synthetic tests for AAL1 denial, AAL2 approval, inactive-admin denial, wrong learner status, under-9 DOB, adult DOB, expired/redeemed invite, and concurrent redemption. No live data, schema, function, grant, or deployment was changed.


## Separate leaderboard-consent RPC production check — 11 December 2026

The production catalog confirms that `submit_studyspace_guardian_link_consent_v2(..., p_leaderboard_consent boolean)` exists. It is SECURITY DEFINER with fixed `search_path=pg_catalog`; EXECUTE is granted to `service_role` only (not anon or authenticated). It delegates to the base token-validation/submission routine, then writes the separate `leaderboard_consent_given` and `leaderboard_consent_recorded_at` fields and inserts a dedicated audit event. A false choice is recorded as false with a null consent timestamp; a true choice records the timestamp.

This confirms the database-side v2 path is available and restricted, while the live deployed `guardian-consent` version 26 still calls the base RPC and therefore drops the separate checkbox value. Repository `main` already contains the v2 invocation, so this is a deployment-drift issue rather than missing implementation. Do not deploy until the exact current repository files are compared with the live function bundle and the release is verified with synthetic true/false submissions. No live function was redeployed and no consent records were written.


## Student-side token hygiene implementation queued — 11 December 2026

A separate Student app draft PR, [Mayendzeke/planner#130](https://github.com/Mayendzeke/planner/pull/130), now implements early capture of the invitation token with `useLayoutEffect`, removes only the `guardian_consent` query parameter via `history.replaceState` while preserving other query parameters/hash, and declares a site-wide `Referrer-Policy: no-referrer` meta directive. A source-level regression test was added.

This is proposed code only: PR #130 is draft and not merged/deployed. GitHub Actions had not reported a workflow run for its head commit at the time of this check. Production HTTP response headers, real-device behavior, browser history/referrer behavior and synthetic invite flow remain unverified. The global app shell still loads Google Fonts; the guardian page therefore still makes a third-party font request unless that asset is self-hosted or the guardian route is isolated. Do not mark the route third-party-request-free or production-ready yet.


## Guardian consent v2 Edge Function deployment — 11 December 2026

The repository `main` source for `supabase/functions/guardian-consent/index.ts` was deployed to production as Edge Function version 27. The deployed bundle was fetched again and confirms that `submit_consent` now invokes `submit_studyspace_guardian_link_consent_v2`, passing the separately submitted `leaderboardConsent` boolean along with the existing consent fields. The function's existing `verify_jwt=false` setting was preserved because the invitation journey is token-based and the handler enforces exact `APP_ORIGIN`, method, token format, one-time invite state, expiry, learner status and DOB eligibility. The service key remains server-side; the three underlying guardian RPCs remain service-role-only.

Deployment verification: Supabase reports ACTIVE, version 27, `verify_jwt=false`; a subsequent fetch returned the v2 RPC invocation and consent boolean. No real guardian submissions or learner records were used in this verification. A synthetic true/false consent test is still outstanding, as are CORS/Origin negative tests, rate-limit/abuse review, and confirmation of the configured APP_ORIGIN and key rotation/secret handling.

The Student privacy patch is proposed separately in [planner PR #130](https://github.com/Mayendzeke/planner/pull/130), still draft/unmerged. At the latest workflow check, Build, Student app quality gate and Google integration checks passed; the Chromium browser smoke job was still running. The site-wide meta referrer directive is not a substitute for verifying the actual HTTP `Referrer-Policy` response header at GitHub Pages. No release certification is implied.


Student guardian token privacy PR #130 was merged on 11 December 2026 as commit `afb8cc6cf4d6df40def5f2ecd626ac2c51cb3627`. All four PR checks completed successfully: Build, Student app quality gate, Google integration checks and Chromium browser smoke (including PWA install/offline reload). GitHub Pages deployment and the post-merge quality workflow were triggered by the push and were still in progress at the last status check. Merge does not establish that real guardian-device testing, HTTP response-header inspection, or live synthetic invite tests have been performed. Google Fonts remain globally loaded in `index.html`; the guardian route is not yet isolated from that third-party request.


## Student guardian-token deployment follow-up — 11 December 2026

Student PR #130 is merged to `main` as commit `afb8cc6cf4d6df40def5f2ecd626ac2c51cb3627`. The corresponding GitHub Pages workflow run [48696521850](https://github.com/Mayendzeke/planner/actions/runs/48696521850) completed with conclusion `success`; both the build and deploy jobs completed successfully. The post-merge quality workflow also passed. The production build included the token-capture change, and its CI steps completed the Supabase connection validation and PWA install-asset verification.

The merged Student page uses `useLayoutEffect` to capture the one-time query token before paint, deletes only `guardian_consent` from the URL with `history.replaceState`, and preserves other query parameters and the hash. The site-wide HTML includes `<meta name="referrer" content="no-referrer" />`. This is a deployed code-level mitigation, not proof of the actual HTTP response header or of all browser history/referrer behavior.

A fresh source inspection confirms `index.html` still loads DM Sans and Manrope from `fonts.googleapis.com` / `fonts.gstatic.com` globally. Therefore the guardian route is not isolated from third-party font requests. No change was made to typography or font hosting during this follow-up.

The live Pages URL could not be reached from the available inspection environment, so the actual response headers and served HTML were not independently fetched. A read-only Supabase log query for `guardian-consent` Edge Function requests returned no matching entries in the queried log window; no synthetic invitation requests were run. No real guardian or learner data was used.

**Current disposition:** deployment is complete and automated checks pass, but guardian-consent release verification remains open. Outstanding: inspect the actual `Referrer-Policy` response header; run invalid-token and wrong-Origin/CORS negative tests; run synthetic true/false leaderboard-consent submissions against a controlled test learner (or isolated test data); review rate limiting and abuse controls; confirm `APP_ORIGIN` and key/secret handling; and complete real-device testing. Do not treat this deployment as a full security or legal certification.


## Guardian-consent live version 27 follow-up — 11 December 2026

A fresh read of the production Edge Function bundle confirms that `guardian-consent` is ACTIVE at version 27 with `verify_jwt=false`. The deployed source:

- Rejects non-POST requests (except OPTIONS preflight).
- Requires a non-empty configured `APP_ORIGIN` and an exact matching request `Origin` for POST actions.
- Returns `Cache-Control: no-store` and `Vary: Origin`.
- Validates the 64-hex-character invitation token before `get_invite` and `submit_consent`.
- Uses SHA-256 token hashes for invite lookup and invokes `submit_studyspace_guardian_link_consent_v2`, passing the separate `leaderboardConsent` boolean.
- Keeps service credentials server-side and uses the publishable/legacy anon key only for the Student password verification step.

The OPTIONS response uses the configured allowed-origin header, but does not independently reject a mismatched Origin at the handler; browsers should refuse a response whose Access-Control-Allow-Origin does not match the requesting origin. The POST path independently enforces exact Origin equality. CORS remains a browser policy, not an authentication boundary.

**Rate-limit observation:** no explicit application-level throttle or per-IP/per-token counter is present in the retrieved version 27 handler. Student password verification is delegated to Supabase Auth, and invite tokens are high entropy, but repeated malformed-token, invite-lookup, or consent-submission requests are not visibly bounded by this handler. This is a hardening item, not evidence that token guessing is practical. Do not add a naive global throttle that could deny legitimate guardians; design bounded limits with privacy-preserving keys, expiry/cleanup, safe concurrency, and operational alerting before implementation.

A read-only query of the Supabase unified Edge Function logs for `guardian-consent` returned no matching rows in the queried log window. This does not prove the function has never been called; retention, sampling, query window and log routing may affect visibility. No test request was sent, and no learner or guardian record was accessed or changed.

**Configuration boundary:** the available project tools expose deployed function source and metadata but do not expose secret values or a safe presence-only read of `APP_ORIGIN`. Therefore the configured value, its exact match to the live Student origin, and secret rotation/key handling remain unverified. Do not print or copy secret values into tickets or chat. Verify presence and correctness through the Supabase Dashboard without revealing the value.

**Current disposition:** version 27 contains the v2 consent fix and the Student token-scrubbing change is merged/deployed with successful CI/Pages deployment. Remaining release gates are actual HTTP response-header inspection, configured `APP_ORIGIN` confirmation, synthetic true/false consent and invalid-token/wrong-Origin tests using isolated test data, rate-limit design/testing, and phone/tablet browser testing. No production schema, secrets, grants, Edge Function, or learner data were changed during this follow-up.


## Follow-up: peer-chat minimum-age and adjacent privacy surfaces — 11 December 2026

A separate Monitor draft PR, [#130](https://github.com/Mayendzeke/studyspace-monitor/pull/130), proposes migration `20261211210000_studyspace_peer_chat_minimum_age_nine.sql`. This is a database authorization/privacy change, not an Edge Function authentication change. It is recorded here because it affects the security boundary around learner-to-learner messaging and discovery.

### Proposed controls and review evidence

- The shared `private.studyspace_peer_chat_eligible(uuid)` helper adds an Eswatini-local minimum age of 9 while retaining the requirement for approved guardian consent for minors. Learner-to-admin/teacher support messaging is intentionally separate and is not disabled by this peer gate.
- Direct/group attachment reads are aligned with message-row authorization; group roster, receipt and presence visibility require eligible peer participants and relevant membership; the friend-profile details RPC rejects an ineligible caller.
- Friend-request pair keys are canonicalized by a BEFORE INSERT trigger and checked against participant IDs. The migration aborts if duplicate participant pairs already exist rather than silently merging or deleting requests.
- Authenticated notification writes are narrowed so clients can update only `read_at`; notification content, identity, routing and event fields remain server-controlled.

The migration is registered as the sole pending source migration in the PR branch's `applied-versions.json`; it is not recorded as remotely applied. The current reviewed PR head is `97b2b762b17d875d97ad0c70abcd0e7dbd9b7b67`.

### Automated evidence

At that exact PR head, GitHub Actions run `48720491230` passed both the isolated PostgreSQL 16 fixture (applying the actual prior peer-privacy migration and this proposed migration, then running authorization/RPC assertions) and the full Monitor build/regression/Edge Function type-check workflow. The PR deploy job was skipped as expected. Separate regression and Google integration runs `48720490991` and `48720490993` also succeeded. The migration-ledger source test passed on main in push run `48704703530` after the preceding ledger reconciliation.

### Disposition and remaining gates

This is a final source review and synthetic CI evidence only. PR #130 remains draft and unmerged; no production migration, grant, policy, function, Edge Function or learner record was changed by it. Before rollout, merge only after owner approval, apply the migration through the controlled Supabase migration process, then run read-only production catalog/ACL/policy assertions. Synthetic CI is not a substitute for real-device or real-user testing. Preserve the support-messaging exception and recheck client update paths if the migration changes.
