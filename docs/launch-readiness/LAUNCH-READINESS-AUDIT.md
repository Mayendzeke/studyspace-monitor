# Study Space Launch Readiness Audit

**Audit date:** 2 December 2026 · **Scope:** Student app, private Monitor, public website  
**Repositories:** Mayendzeke/planner · Mayendzeke/studyspace-monitor · Mayendzeke/studyspace-website

## Evidence reviewed

- Public GitHub repository metadata and default-branch source trees.
- Student app React entrypoint and package manifest.
- Monitor React entrypoint and package manifest.
- Website privacy.html, terms.html, index.html and static asset references.

This is a source review, not a production penetration test, legal opinion, screen-reader audit or end-to-end test. Items marked "verify" require runtime evidence.

## Findings by requested item

| # | Area | Initial finding | Required action |
|---|---|---|---|
| 1 | Privacy policy | Existing website policy v1.1 covers age 9+, guardian process, AI, Google OAuth, Supabase and payment reference. Provider/retention details remain partly dynamic. | Replace/update with approved policy; verify live processors, legal entity, transfer safeguards and retention. |
| 2 | Terms | Existing Terms v1.2 describe trial, plans, MoMo and general rules. Liability and consumer-law terms need legal review. | Publish reviewed v2; ensure student acceptance stores version and actor/guardian role. |
| 3 | Refunds | Existing terms state generally non-refundable after activation except major provider error. No separate policy confirmed. | Publish standalone policy and show it before payment. |
| 4 | Cookies/storage | Student source uses localStorage and Dexie/IndexedDB; PWA is present in dependencies. | Inventory actual cookies, local/session storage, IndexedDB and service-worker caches; add consent only for non-essential tracking. |
| 5 | Consent banner | No consent banner confirmed in reviewed entrypoints. | Implement only after classifying actual technologies; reject non-essential by default. |
| 6 | Form consents | Terms and guardian consent components exist. All forms and server-side consent logs have not yet been audited. | Inspect each form and database write; separate required terms/guardian approval from optional marketing consent. |
| 7 | Data minimisation | Student profile and onboarding include education/identity fields. Full schema/payload audit not completed. | Map each field to purpose, necessity, retention and access policy; remove unsupported fields. |
| 8 | Third-party SDKs | Confirmed package dependencies include React, Supabase JS, Dexie, Lucide, PDF/PPTX and document parsers; website references Google Fonts and Unsplash. | Generate lockfile/SBOM, inspect all imports/scripts/network requests and verify AI/email/analytics/crash providers. |
| 9 | Dark patterns | No complete journey audit performed. | Test sign-up, trial, pricing, payment, cancellation and deletion on mobile and desktop. |
| 10 | Fees/pricing | Website Terms disclose E100/7 days, E180/14 days, E350/28 days and manual MoMo verification. | Ensure all payment screens repeat full amount, term, one-off/renewal status and any tax/fees. |
| 11 | Reviews | Website shows one anonymous learner quote labelled “Shared with permission” and explicitly says reviews are not invented; the app/Monitor has testimonial permission controls. | Verify the underlying consent record and withdrawal route; keep learner identity private and never imply independent verification without evidence. |
| 12 | Claims | Website explicitly says MIΛ does not promise perfect accuracy or guaranteed grades; it includes feature and curriculum-support claims. | Keep the no-guarantee caveats; verify every feature and curriculum claim against live production functionality and remove unsupported claims. |
| 13 | Alt text | Brand mark images use empty alt in app (appropriate if decorative inside labelled home button). Website logo has descriptive alt. | Automated image inventory plus manual meaningful/decorative classification. |
| 14 | Contrast | Monitor CSS defines muted text and neumorphic surfaces; CSS focus outline exists for buttons. | Run WCAG 2.2 AA contrast tests for all themes, states, text sizes and controls. |
| 15 | Keyboard | Escape closes mobile navigation in both apps; Monitor has a scrim. | Add focus management, focus return, focus trap for modal dialogs, full keyboard tests and visible focus on every control. |
| 16 | Business details | Website policy includes Ezulwini, email and WhatsApp. Legal entity and formal address remain unconfirmed. | Add verified legal information and support hours to public footer and student settings; a draft business details page and links are now prepared. |
| 17 | Children | Student app contains age validation at 9+, GuardianConsentPage and guardian terms flow. | Verify guardian identity/authority, under-age rejection, child privacy notices, safeguarding and audit logs end-to-end. |
| 18 | Unsubscribe | Marketing email configuration not confirmed. | If marketing exists, implement one-click unsubscribe and preference centre; keep service notices separate. |
| 19 | Image licensing | Website uses a remote Unsplash image in OG metadata; license/asset provenance for all files not audited. | Create asset register; retain licence evidence and replace unverified assets with owned/licensed media. |
| 20 | Deletion | Student app has account/security settings components; deletion workflow not confirmed. | Implement authenticated request, guardian pathway, backend deletion orchestration, retention exceptions and completion status. |

## High-priority launch blockers

1. Confirm the controller/legal entity and support contact.
2. Verify all production processors and international data transfers, especially AI provider settings.
3. Verify guardian consent and children's data handling end-to-end.
4. Confirm retention periods and implement a deletion workflow across Supabase, storage, local IndexedDB and backups.
5. Confirm RLS and storage bucket policies; verify Monitor owner/MFA restriction.
6. Test the complete payment journey and refund/cancellation disclosure.
7. Complete WCAG 2.2 AA contrast, keyboard and screen-reader testing.
8. Verify cookie/local storage inventory and ensure optional tracking is consent-gated.
9. Verify stock-image licence provenance and all testimonial permissions.
10. Run production builds, functional tests, dependency/security audit and mobile regression.

## Sign-off

- Product owner: [NAME / DATE]
- Privacy/legal reviewer: [NAME / QUALIFICATION / DATE]
- Accessibility reviewer: [NAME / DATE]
- Technical release owner: [NAME / DATE]

**Release status:** NOT YET VERIFIED. Draft documents and source changes do not establish production compliance.

## Changes prepared on branch launch-readiness-2026-12

- Added expanded Markdown drafts for Privacy, Terms, Refund/Cancellation and Cookie/Local Storage policies.
- Replaced the website Privacy screen page with the expanded policy draft; rebuilt the public Terms screen page to mirror the current in-app Terms version 2026-11-24-v9 exactly; added Refund, Cookie and Business Details pages. The separate Markdown Terms v2 remains an internal proposed revision only.
- Added website footer links for Privacy, Terms, Refunds, Cookies, Business Details and persistent Cookie Settings.
- Added website cookie preference controls with Accept All, Reject Non-Essential, Manage Preferences and saved preference state. No optional tracking provider is enabled by this component alone.
- Added a student-app cookie consent component with the same preference categories and a persistent Cookie Settings control.
- Added a student Account Security privacy-request panel for access, correction, restriction and deletion requests; it prepares email/WhatsApp messages for manual handling and does not erase data automatically.
- Added business/legal information and policy links to the student Account Security settings screen.
- Changed the student navigation hierarchy so the brand is followed immediately by the navigation list. The collapsed sidebar shows a right arrow; the expanded sidebar shows an X. The mobile More control also changes to a right arrow when closed and X when open.
- Corrected a stale guardian confirmation message that incorrectly said the trial was 48 hours; it now says 7 days (168 hours), matching the current product rule.
- Kept the in-app Terms acceptance version at 2026-11-24-v9 to avoid a frontend/backend version mismatch; added links to the full Privacy, Refund and Cookie notices. A new terms version should be issued only after the Monitor/backend acceptance path is aligned and the final legal copy is approved. The new website Terms page is explicitly marked as a draft that must be reconciled with the full in-app v9 text before publication.
- Added an owner Documents page to Monitor, behind the existing administrator authentication and MFA gates, with downloadable policy drafts, legal screen pages and operational registers.
- Added business/legal information, third-party services, consent/forms, retention/deletion, accessibility and image licensing registers.

## Additional critical findings

1. **AI disclosure must match the current in-app Terms:** learner-facing MIΛ is described as Cloudflare Workers AI (Gemma); learner homework fallback may also use Cloudflare. Google Gemini API is described as adult Monitor/admin-only, with Cloudflare fallback. Do not describe Gemini as the student MIΛ provider. Confirm production settings match this separation.
2. **Other identified processors:** Supabase primary project region is stated in current in-app Terms as eu-west-1 (Ireland), while Edge Functions and storage delivery may be global; 8x8 JaaS may process classroom audio/video; Meta/WhatsApp processes support and payment evidence; MTN MoMo processes payments. Confirm current production use and contracts.
3. **Account deletion is not automated.** StudentAccountSecurity now includes a manual privacy-request intake panel that prepares an email or WhatsApp request. It does not create a backend ticket, verify guardian authority automatically, revoke sessions, or erase database/storage records. A complete authenticated request queue and backend erasure orchestration remain a release blocker.
4. **Business identity and controller notification:** current in-app Terms v9 identify Ayanda Zwane as Founder and Owner and state formal business registration is pending. DPA section 46 requires a controller to notify the Commission of applicable processing. Confirm whether the stated data-related certificate evidences section 46 controller notification, processor registration or another authorisation. Do not call Study Space a registered company or claim blanket approval without evidence.
5. **Children's data is sensitive under the Act:** section 2 includes data related to children in sensitive personal information; section 22 prohibits processing sensitive personal information unless specifically permitted; section 29(a) includes prior parental consent for a child subject to parental control. The student registration code captures a learner's name, date of birth, sex and credentials to create a pending guardian-verification account, while preventing learning access until approval. Obtain local legal advice on the lawful basis for this minimum pre-consent registration/guardian-invitation processing. Verify that no academic records, learning activity or AI processing is enabled before guardian approval.
6. **Marketing email:** no email/newsletter provider was confirmed in the reviewed package manifests or pages. The guardian form has a separate optional testimonial-marketing permission, unchecked by default. If email marketing is later enabled, implement one-click unsubscribe and a suppression list before sending.
7. **Website Terms alignment:** the public `terms.html` page has now been rebuilt to mirror the full in-app Terms version 2026-11-24-v9. The Markdown Terms v2 remains an internal proposed future revision only and must not be treated as effective until legally reviewed and aligned with a new backend acceptance version. The in-app v9 statement about the data-processing approval/registration must be checked against the actual certificate scope before publication.
8. **Data-rights deadline discrepancy:** EDPA's public guidance states 30 days for access and erasure, and one calendar month for rectification; section 20(5) of the Act states 14 days to notify the outcome of a section 20(1) correction/deletion request. The documents now adopt a conservative 14-day outcome target for section 20 requests and 30 days for access pending formal clarification. This requires Eswatini legal/regulator confirmation.
9. **Guardian re-acceptance path:** the generic Student app Terms re-acceptance component exposes a parent/guardian role choice and typed name. The existing new-enrolment and guardian-token flows have a separate guardian verification process, but the backend actor/authority validation for a future Terms-version re-acceptance was not verified. Keep in-app Terms v9 unchanged until a guardian-authenticated re-acceptance path and immutable consent evidence are confirmed.
10. **Mandatory sex field:** both password and Google learner registration currently require a Male/Female selection; the value is stored in learner profile metadata and locked after registration. A clear learning-service necessity was not established in this source review. Document the purpose and lawful basis or remove the requirement; do not retain it merely for convenience or assumed demographics.

## Verification boundary

All implementation changes remain on the named feature branches; no PR has been merged and no production deployment has been made from these branches. Latest automated checks on the current branch heads:

- **Student app:** production build, quality gate, Google integration checks, Chromium browser smoke and PWA/offline reload all passed on commit c0de02f08be6c88fb5179b0ef27ae4f3189ea9ed. The browser smoke verifies desktop destinations, sidebar collapse persistence, mobile drawer open/close, 390px and 320px layouts, theme switching, MIΛ return and offline reload. An earlier smoke failure was a test-selector mismatch: the visible label is “More” while its accessible action name is “Open menu” / “Close menu”. The interface labels were kept action-specific and the test was corrected to target them precisely.
- **Website:** static quality checks and static-site build/artifact creation passed on commit c1488034aca244fa84071ff09c1330d5c278df26 after removing the internal Markdown/CSV documents from the current public branch. The Pages deploy job was skipped because this is a pull-request branch. The Pages deploy job was skipped because this is a pull-request branch.
- **Monitor:** automated regression suite, production Edge Function type checks, dependency audit report, Supabase configuration checks, unauthenticated endpoint checks, production build and PWA/MIΛ handoff checks passed on code commit eb8293c19d1f9a9d5894c8593ec032f59c89ed0a. The current PR head 61e204889009ba2619f2a3f53d549e443f398baa adds only an audit-document update. The Pages deployment is not run from this pull-request branch.

These checks do not replace manual TalkBack/NVDA testing, a complete WCAG 2.2 AA contrast and interaction audit, production network capture, RLS/storage policy verification or a penetration test. No database migration or automated account-erasure orchestration has been implemented. The student privacy-request panel is manual intake only; it does not create a backend ticket, revoke sessions or delete records. Cookie preferences are stored locally; they do not create a central server-side consent audit record and do not automatically gate any future analytics/marketing SDK. Every optional tag must explicitly read and obey saved consent before loading, with a suitable guardian/age process for minors. If proof of consent is required, add a server-side consent log with purpose, version, actor and timestamp. Production build output still warns about large JavaScript chunks; the app has route-level lazy loading and excludes several heavy chunks from precache, but first-load performance should be measured on lower-end devices.

The website visual refinement pass adds consistent layered glass surfaces, restrained 3D depth and mobile-specific lighter effects. Refund policy copy was also corrected to remove unverified fixed response/settlement promises; the public draft now says requests are reviewed promptly and mandatory statutory deadlines remain applicable.

## Internal document access

All Markdown/CSV launch-readiness working documents have been moved out of the public website repository into this private Monitor repository under `docs/launch-readiness/`. The public website repository retains only the screen-ready HTML policy pages. The Monitor Documents tab remains gated by administrator authentication and MFA; its internal document links use the private GitHub repository and require the owner's GitHub repository permission. The download action opens GitHub's authenticated raw-file endpoint. This is repository-level access control, not a replacement for a dedicated private document-storage service. The Markdown/CSV files have been deleted from the current public website branch, but their earlier commits remain in that public repository's Git history. A normal file deletion does not erase prior commits. No student records, passwords, API keys or payment credentials were found in the moved files; they contain owner contact details and operational/compliance working notes. Full historical removal would require an owner-approved repository history rewrite and force-push, or another GitHub-supported sensitive-data purge procedure. Do not store completed privacy-request records, student data, passwords, API keys or payment credentials in Git.

## Contrast improvements completed for new controls

- Student light-theme subtle text token darkened to #5b6981 (approximately 4.9:1 against the app background).
- Student light-theme privacy/policy links use #23795f (approximately 5.3:1 against white); the cookie Accept button uses white text on the same darker green (approximately 5.3:1).
- Student dark-theme cookie Accept button retains dark text on the mint background (approximately 9.6:1).
- Website cookie banner body text measures approximately 6.6:1 against its panel background.
- Monitor document metadata and footnote text were darkened to improve small-text contrast.

These spot checks apply only to the new controls and selected tokens. They are not a full WCAG contrast audit of every page, component, state or theme.
