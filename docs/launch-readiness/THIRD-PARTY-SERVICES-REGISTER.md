# Study Space Third-Party Services Register

**Responsible owner:** Ayanda Zwane · **Review date:** 2 December 2026 · **Status:** Source-level inventory only; production network/configuration and provider contract verification incomplete

| Provider / dependency | Observed purpose | Data potentially exposed | Required verification |
|---|---|---|---|
| Supabase JS / platform | Auth, database, storage, Edge Functions | Account IDs, profiles, education records, content, session tokens | Project region, DPA, RLS, storage policies, backup retention, logs, subprocessors |
| Google OAuth | Optional sign-in / identity linking | Google subject ID, display name, verified email | OAuth scopes, consent screen, account-link behavior, redirect URIs |
| Cloudflare Workers AI (Gemma) | Learner MIΛ and homework fallback, as described in in-app Terms | Learner prompts, academic context and supported attachments | Confirm current model, regions, retention, training use, DPA and child-data terms |
| Google Gemini API | Adult Monitor/admin AI only, as described in in-app Terms; Cloudflare fallback | Admin-provided prompts and content | Confirm billing tier, model, region, retention, training settings; enforce no learner identifiers/confidential learner records |
| GitHub Pages | Public website hosting | Request IP/browser metadata | Hosting terms, logs, geographic processing |
| MTN MoMo | Customer-initiated payment | Payment metadata held by MTN; Study Space manually receives reference/confirmation | Recipient details, transaction data, reconciliation and refund workflow |
| 8x8 JaaS | Live classroom audio/video when enabled | Room identifiers, participant and media stream data | Confirm use, region, retention, recording status, participant notices and DPA |
| Meta / WhatsApp | Customer support and payment evidence sent by users | Messages, phone number, attachments and transaction evidence | Verify business account, notices, access controls and retention; do not request PINs/passwords |
| Google Fonts | Website font delivery | Browser request metadata/IP | Self-host fonts where practical; verify requests and terms |
| Unsplash remote image | Website Open Graph/social preview | Browser/crawler request metadata/IP | Asset provenance, licence and external request |
| React, React DOM, Vite | App framework/build | No provider data by themselves | Keep patched; inspect build output and transitive dependencies |
| Dexie / IndexedDB | Local/offline learning storage | Local tasks, sessions and cached records | Local data lifecycle, sign-out clearing, shared-device protections |
| PDF.js, PPTX/docx parsers, fflate, pdf-lib | Document viewing/processing | User-selected files processed in browser | Version audit, file-size limits, parser safety |
| Lucide React | UI icons | No personal data by itself | Keep patched |
| Tesseract.js | Monitor OCR dependency | Image/file data if invoked | Verify whether loaded and whether OCR is local or external |

## Direct package-manifest inventory (verified in current main manifests)

**Student app:** React 18.3.1, React DOM 18.3.1, Supabase JS 2.57.0, Dexie 4.0.11, Lucide React 0.468.0, PDF.js 4.10.38, fflate 0.8.2, @extend-ai/react-pptx 0.2.2, pdf-lib 1.17.1, docx-preview 0.4.1, Vite PWA plugin 1.3.0. Build tooling: Vite 8.3.6 and TypeScript 5.6.3.

**Monitor:** React 19.0.0, React DOM 19.0.0, Supabase JS 2.57.0, Lucide React 0.468.0, PDF.js 4.10.38, Tesseract.js 7.0.0, Vite PWA plugin 1.3.0. Build tooling: Vite 8.3.6 and TypeScript 5.8.3.

No direct analytics, session-replay, crash-reporting, email-marketing or payment SDK dependency was present in those two package manifests. This does not rule out remote scripts, custom fetch calls, transitive packages or provider integrations configured in Edge Functions. The website package manifest was not available at the expected root path during this review; inspect its static scripts and network requests directly.

## Eswatini data-protection controls to verify

- Data Protection Act, 2022 section 16 requires written contracts governing processor processing and confidentiality/security measures. Obtain and retain the relevant processor agreements / data-processing terms for Supabase, AI, hosting, classroom and messaging providers.
- Sections 32–33 govern cross-border transfers. Map each provider's actual processing locations (including subprocessors, logs, AI inference, storage and backups), assess adequacy/available derogations, and obtain Commission authorisation where required. A generic privacy-policy statement is not a transfer safeguard.
- Section 46 requires controller notification to the Commission and specifies processing details, including recipients and planned cross-border flows. Confirm whether the owner's stated certificate evidences this notification and whether changes require updates.
- Sections 2, 22 and 29 address children's data as sensitive personal information and permitted processing grounds, including prior parental consent where applicable. Confirm the guardian process and pre-consent registration data with local counsel.

Official Act: https://gov.sz/images/ICT/DATA-PROTECTION-ACT.pdf

## Required discovery before launch

- [ ] Inspect package-lock files and generate a software bill of materials (direct + transitive dependencies).
- [ ] Search all imports, scripts, iframes, workers, CDNs and remote font/image references.
- [ ] Inspect production browser network requests on public website, student app and Monitor.
- [ ] Identify every analytics, crash reporting, session replay, push, email, CAPTCHA and payment SDK actually enabled.
- [ ] Record provider legal entity, role, purpose, data categories, region, retention, DPA, subprocessors and transfer safeguards.
- [ ] Disable/remove unused packages and external scripts.
- [ ] Keep non-essential tracking disabled until valid consent is recorded.
- [ ] Keep secrets server-side; never ship service-role keys in Vite client bundles.

Do not infer active use merely because a dependency appears in package.json. Verify runtime imports and network behavior.
