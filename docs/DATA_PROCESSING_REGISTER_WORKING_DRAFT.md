# Study Space — Data Processing Register (Working Technical Draft)

**Status:** Internal working draft — not a privacy notice, legal opinion, or compliance certification.  
**Prepared:** 11 December 2026  
**Scope:** Student application, Study Space Monitor, Reading Room, Supabase project, and connected service flows reviewed in source code and project configuration.  
**Owner review required:** Yes. Eswatini-qualified legal review required before public use.

## 1. Purpose and evidence standard

This register records what the reviewed implementation appears to collect, use, store, or transmit. It distinguishes code-observed behaviour from items that still require confirmation against provider contracts, production settings, invoices, support arrangements, and actual operational practice.

Do not treat an implementation reference as proof that a feature is enabled in production, that a provider processes data only in the stated way, or that a legal basis/transfer mechanism is sufficient.

## 2. System and service inventory

| System / service | Observed role | Evidence / verification needed |
|---|---|---|
| Study Space Student | Learner-facing account, planner, assessments, MIΛ assistant, Reading Room and progress | Confirm production build/version and enabled features. |
| Study Space Monitor | Founder/admin operations, learner administration, editorial Reading Library management, operational assistant and story generation | Confirm deployed functions, enabled modules, operator access and actual use. |
| GitHub Pages | Hosts public website and Student/Monitor frontends | Confirm GitHub account/organisation, support access, deployment retention and applicable service terms. |
| Supabase | Authentication, PostgreSQL database, Edge Functions and related application services; project ref `tibcoottzstnqkfpwabk`; project region observed as `eu-west-1` | Obtain current Supabase DPA, subprocessor list, region/backup/logging details, retention, support access and transfer terms. |
| Google OAuth | Student sign-in / account linking | Confirm exact OAuth scopes, Google project ownership, consent-screen text, token handling and applicable Google terms. |
| Google Fonts | Frontend font delivery is referenced in the application | Confirm which pages load it, whether self-hosting is feasible, and what connection metadata is disclosed to Google. |
| Cloudflare Workers AI | Student MIΛ model inference; Monitor administrator assistant fallback | Confirm account/contract, model availability, processing region, logging/retention, abuse monitoring, subprocessors, training use and transfer safeguards. |
| Google Gemini API | Monitor story generation and administrator AI flow | Confirm which Gemini product/plan is actually used, billing state, API terms, processing location, logging/retention and DPA. Do not assume the administrator API and consumer Gemini services have identical terms. |
| Mobile Money / manual payments | User-provided payment channel and manual verification process | Confirm the actual payment provider, records received, staff access, reconciliation records, retention and whether any provider receives learner identifiers. No automated payment gateway was verified in this review. |
| Analytics / advertising | Student privacy-choice code states optional analytics/marketing providers are not currently connected | Re-run production network inspection and inspect tags, dependencies, hosting/CDN and third-party scripts before making a public no-tracking claim. |

## 3. Categories of personal information

The following categories are visible in the reviewed registration and application flows. Confirm each field against the production schema and actual collection.

| Category | Examples / purpose observed | Data subject |
|---|---|---|
| Account and identity | Email, full/legal name, preferred name, Student ID, Google account identity | Learner; guardian where applicable |
| Demographic / eligibility | Date of birth, sex, country; age calculation and age-gated access | Learner |
| Guardian and consent | Guardian identity/contact/relationship, consent and verification information in the guardian flow | Guardian and learner |
| Education profile | Education level, grade, curriculum, academic year/course, subjects and target marks | Learner |
| Learning activity | Goals, study plans, schedules, Reading Room progress, exercise assignments, attempts and marks | Learner |
| AI interactions | MIΛ prompts, responses, conversation history, saved learning observations, relevant subject/goal/assessment context, optional image attachments | Learner |
| Account / service administration | Role, account status, trial dates, subscription tier/expiry, terms version/acceptance, support and verification records | Learner; administrator |
| Payment administration | Manual payment reference (Student ID) and information submitted for payment verification | Learner / payer |
| Technical / security | Authentication events, request metadata, error/security logs and device/browser data to the extent collected by hosting, database and providers | User / administrator |

**Data minimisation warning:** Student MIΛ currently loads learner profile and academic context server-side and sends relevant academic context with the prompt to the AI provider. The reviewed handler does not demonstrate a comprehensive server-side redaction layer for personal identifiers in free-text prompts or attachments. The in-app warning not to submit identifying or sensitive data is not equivalent to technical redaction.

## 4. Purposes and processing flows observed

### 4.1 Registration, authentication and account management
- Google OAuth is used for sign-in/account linking.
- Google registration asks for full name, preferred name, date of birth, sex and country, and includes terms acceptance for adult learners.
- The registration flow distinguishes learners under 18 and directs them into a guardian-verification process.
- The Student MIΛ Edge Function checks authenticated identity, learner role/status, date of birth, current terms version and active subscription/trial before responding.
- Confirm exact registration fields, guardian workflow, lawful basis, and whether all collected fields are necessary.

### 4.2 Learning and Reading Room
- Learning profile, subjects, goals, assessment context and progress support educational planning and personalised learning.
- Published Reading Room content is loaded by the Student reader; reading progress is persisted locally and in the application database.
- The reader uses browser IndexedDB for local/offline caching. Confirm what is cached, cache invalidation, shared-device behaviour, local deletion on sign-out/account closure, and whether personal data is stored in the cache.
- Book answer keys are kept in a private schema; learner-facing access is intended to exclude answer keys.

### 4.3 Student MIΛ AI processing
- The deployed Student MIΛ provider implementation identifies Cloudflare Workers AI.
- Primary model: `@cf/google/gemma-4-26b-a4b-it`.
- Secondary fallback model: `@cf/qwen/qwen3.8-27b`.
- The handler supplies relevant learning context, including education level, grade, curriculum, subjects, goals, saved learning observations and recent assessment labels/scores. Learner text prompts and supported image attachments may be transmitted for inference.
- The provider code sets `store: false` in the request payload. This is an application request setting, not proof of provider-side zero retention or absence of security/abuse logs.
- The currently reviewed Student terms refer to the Student AI service as Cloudflare Workers AI / Gemma but do not clearly identify the Qwen fallback model. Public disclosure must describe the provider and fallback accurately without implying that model names alone establish data protection.
- Confirm actual Cloudflare account product, model routing, regional processing, retention, abuse monitoring, subprocessors, training use, and contract terms.

### 4.4 Monitor AI processing
- Story-generation implementation is configured to use Google Gemini API for administrator-created educational manuscripts; story generation is a distinct workflow from Student MIΛ.
- The Monitor administrator assistant has a separate provider path and may use a secondary provider fallback.
- Confirm exact functions, provider routing, API product/plan, billing status, prompts sent, whether learner/guardian records can be included, and provider data terms.
- Operational rule: do not send identifiable learner or guardian information or confidential learner records to administrator AI tools. Prefer anonymised teaching prompts.

### 4.5 Manual payments and support
- Payment is described operationally as manual mobile-money verification, with Student ID used as payment reference.
- No automated payment processor integration was established by this code review.
- Confirm which payment service is used, whether payer name/phone/transaction reference/receipt is collected, where those records are stored, who can see them, reconciliation practices and retention.
- Confirm WhatsApp support usage, what personal information is shared through that channel, and whether the support number is an official business account.

## 5. Storage, access and security controls observed

| Area | Observed control | Remaining verification |
|---|---|---|
| Supabase database | Public-schema tables reviewed have RLS enabled; application policies exist for key book/chapter/question tables. | Complete table-by-table RLS/policy/grant audit; test real learner, guardian, Founder and unauthenticated sessions. |
| Reading answer keys | Private-schema answer-key table with RLS; no learner-facing policy observed in the review. | Verify all RPCs, functions, views and service-role code cannot disclose keys. |
| Documents | Founder-only Documents feature uses AAL2 and Founder check; read-only UI; no browser writes. | Perform Founder AAL2 live-session test and audit admin access/logging. |
| Edge Functions | Student MIΛ validates bearer token and checks user identity/profile before AI processing. | Review every deployed function, JWT setting, service-role use, rate limiting, logs and abuse controls. |
| Browser storage | Reading Room uses IndexedDB for offline caching. | Verify cache contents, shared-device privacy, logout/closure clearing and expiry behaviour on actual devices. |
| Transport | Supabase/GitHub-hosted services use HTTPS endpoints in reviewed configuration. | Verify custom domains, TLS, CSP, CORS, headers, secrets management and production network calls. |
| MFA | Founder Documents access is intended to require AAL2. | Confirm Founder MFA enrolment, recovery, enforcement and other privileged accounts. |

### Supabase advisory findings requiring triage
A recent Security Advisor review reported:
- 77 authenticated-executable SECURITY DEFINER functions;
- 15 RLS-enabled tables without policies;
- a public-schema `pg_net` extension;
- leaked-password protection disabled;
- limited MFA options;
- public/anonymous table grants that require least-privilege review.

These findings are not, by themselves, proof of a breach. Each needs an owner, impact assessment, remediation or documented reason for acceptance. Do not disable production features or alter policies without regression testing.

## 6. Retention, deletion and data-subject requests

**Not verified.** The reviewed material does not establish a complete, operationally tested retention schedule covering:
- active database records;
- Supabase backups and point-in-time recovery;
- Edge Function, authentication and security logs;
- Cloudflare and Google AI request/safety logs;
- GitHub deployment and repository logs;
- IndexedDB and browser caches;
- payment and reconciliation records;
- WhatsApp/email support records;
- archived or exported records.

Before publication, the owner must approve a record-by-record retention schedule, deletion/closure workflow, legal-hold exceptions, backup expiry approach and request-handling procedure. Test access, correction, deletion/restriction and consent-withdrawal requests end to end. Do not promise immediate erasure from provider backups unless verified.

## 7. International transfers and processors

The Supabase project region observed in configuration is `eu-west-1`. This does not establish the location of all backups, support, authentication, Edge Function execution, AI inference, CDN delivery or subprocessors.

The Google and Cloudflare services can involve infrastructure outside Eswatini. Exact countries and applicable safeguards have not been verified. Obtain current DPAs, subprocessor lists, transfer terms, region commitments, retention terms and support-access information from each provider. Eswatini counsel must assess the actual transfer route and legal mechanism before publication.

## 8. Public-facing notice reconciliation

The Student terms currently describe:
- categories of learner and guardian data;
- learner/guardian consent expectations;
- Supabase and external service use;
- Student AI processing;
- rights/request channels and retention language.

Before these statements are published as final:
1. Reconcile Student MIΛ's Qwen fallback with the provider disclosure.
2. Confirm exact Google and Cloudflare products, terms, retention and transfer information.
3. Verify the legal controller's full legal name, physical/business address and privacy contact.
4. Replace generic retention statements with an approved, achievable schedule.
5. Verify guardian consent and age-assurance processes in production.
6. Confirm payment and WhatsApp support data flows.
7. Complete Eswatini legal review and document sign-off.

## 9. Evidence register and owner actions

| ID | Evidence / action | Owner | Status |
|---|---|---|---|
| DP-01 | Confirm controller's legal identity, registered/business address and privacy contact | Founder | OPEN |
| DP-02 | Provide data-processing certificate/approval and scope; confirm it covers the actual services and age groups | Founder | OPEN |
| DP-03 | Obtain current Supabase DPA, subprocessors, region/backup/logging/retention information | Founder / technical | OPEN |
| DP-04 | Obtain Cloudflare Workers AI terms/DPA, model routing, regions, logs and subprocessors | Founder / technical | OPEN |
| DP-05 | Obtain Google Gemini API terms/DPA, product/plan, billing status, regions, logs and subprocessors | Founder / technical | OPEN |
| DP-06 | Confirm Google OAuth scopes, consent screen, token retention and Google terms | Technical | OPEN |
| DP-07 | Confirm manual payment provider, records, reconciliation and retention | Founder / finance | OPEN |
| DP-08 | Confirm WhatsApp support practices and records | Founder / support | OPEN |
| DP-09 | Produce and test full retention/deletion schedule | Technical / operations | OPEN |
| DP-10 | Test child/guardian consent and verification journeys with test accounts | Product / operations | OPEN |
| DP-11 | Reconcile public terms and privacy notice with observed provider routing | Technical / legal | OPEN |
| DP-12 | Conduct production network inspection for tags, scripts, cookies and external calls | Technical | OPEN |
| DP-13 | Complete Supabase security advisory triage and least-privilege review | Technical / security | OPEN |
| DP-14 | Obtain written Eswatini legal review and approval of public notices and consent process | Eswatini counsel | OPEN |
| DP-15 | Conduct manual Android/iOS accessibility and privacy/cache tests | QA | OPEN |

## 10. Release status

**NOT CLEARED FOR PUBLIC LEGAL/PRIVACY PUBLICATION.** This register is a technical working draft only. All open evidence items must be resolved or explicitly assessed by qualified counsel. Do not represent this document as a completed DPIA, legal opinion, statutory filing or proof of compliance.
