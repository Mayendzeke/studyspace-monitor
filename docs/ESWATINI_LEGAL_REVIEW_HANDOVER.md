# Study Space — Eswatini Legal Review Handover Pack

**Status:** Confidential internal briefing draft for review by an Eswatini-qualified legal practitioner.  
**Prepared:** 11 December 2026  
**Not a legal opinion:** No conclusion is made that Study Space complies with Eswatini law.

## 1. Review requested

Please review Study Space's actual production data practices and advise whether the proposed public launch, learner registration, guardian consent, AI services, Reading Room and international provider arrangements comply with applicable Eswatini law, including the Data Protection Act, 2022 (Act No. 5 of 2022), and any applicable regulations, commencement instruments, regulator guidance or other education/consumer laws.

Please provide written advice on:
- lawful bases and conditions for processing each category of learner and guardian information;
- processing of children's information and any sensitive personal information;
- age assurance, parent/legal guardian authority and verifiable consent;
- collection notices and required disclosures at the point of collection;
- controller/processor roles, contracts and subprocessor obligations;
- international transfers and the adequacy of safeguards for each actual transfer route;
- retention, deletion, access, correction, restriction, objection and consent withdrawal;
- security controls, breach response and notification duties;
- AI profiling/personalisation, model-provider processing and whether a DPIA or other assessment is required;
- records of processing, registration/notification requirements, and any sector-specific obligations;
- enforceability and fairness of terms, trial/subscription, manual payment and refund wording;
- accessibility and safeguarding obligations relevant to a learning service used by children.

## 2. Product and data-flow summary

Study Space is an Eswatini education service for learners aged 9 and older. The Student app supports learner accounts, study planning, assessment and progress, Reading Room content, and MIΛ educational assistance. Monitor is the Founder/admin environment used for account operations, educational content and AI-assisted story creation.

The technical review observed:
- GitHub Pages hosting for public web and frontend deployments;
- Supabase authentication, database and Edge Functions; project region `eu-west-1`;
- Google OAuth for sign-in/account linking;
- Google Fonts referenced by the frontend;
- Cloudflare Workers AI for Student MIΛ, with Gemma 4 primary and Qwen 3.8 secondary fallback;
- Google Gemini API for Monitor story generation and a separate administrator AI workflow;
- manual mobile-money payment verification described by the business; no automated gateway verified;
- IndexedDB for Reading Room offline cache.

The companion document `DATA_PROCESSING_REGISTER_WORKING_DRAFT.md` lists the observed categories, purposes, flows, security controls and unresolved evidence requests. Please review it against production configuration and provider contracts, not as a substitute for them.

## 3. Child and guardian process — priority issue

The registration code asks for date of birth and blocks registration for users under 9. It distinguishes adult learners from learners under 18 and directs minors into a guardian-verification flow. The guardian flow appears to collect guardian identity/contact/relationship and consent information, with administrator verification before learner activation.

Please verify:
- whether the guardian is a parent or a legally authorised guardian and how authority is checked;
- whether consent is informed, specific, freely given, recorded and withdrawable;
- whether the notice is presented to both the guardian and child in an age-appropriate form;
- which processing is necessary for service delivery versus optional processing;
- whether sex, exact date of birth, country and other fields are necessary and proportionate;
- whether any separate permission is needed for AI assistance, images, analytics, public leaderboards, testimonials or marketing;
- how guardian requests and changes of guardianship are handled;
- whether the stated minimum age and age bands are lawful and consistent with the certificate/approval scope.

Do not infer that a data-processing certificate or approval automatically resolves every legal basis, child-consent or cross-border transfer requirement.

## 4. AI provider review — priority issue

### Student MIΛ
The deployed Student AI provider code identifies Cloudflare Workers AI:
- Primary model: `@cf/google/gemma-4-26b-a4b-it`
- Secondary fallback: `@cf/qwen/qwen3.8-27b`

The request can include a learner's prompt, relevant academic context, saved learning observations, recent assessment labels/scores and optional supported image attachments. The provider request includes `store: false`; this is not proof that Cloudflare retains no logs or safety records.

The current Student terms describe Cloudflare Workers AI and Gemma but do not clearly identify the Qwen fallback. Counsel should advise what provider/model-level disclosure is legally required and whether the notice should name the fallback model or describe it as a second Cloudflare-hosted model service.

### Monitor administrator AI
Monitor story generation is configured for Google Gemini API. The administrator assistant is a separate workflow with its own provider fallback. The intended operating rule is to use anonymised, non-confidential educational material and not submit identifiable learner/guardian records.

Please review the actual provider code and contracts, determine whether these are Google Gemini API services rather than consumer Gemini services, and confirm the relevant processing, logging, training, retention and transfer terms.

## 5. Cross-border transfer and processor documents required

The technical project region reported for Supabase is `eu-west-1`. It does not prove that every service, support operation, backup, Edge Function, authentication event, CDN or AI request remains in that region.

Before giving an opinion, please request and review:
1. Supabase DPA, current subprocessor list, project region/backup/Edge Function information and transfer clauses.
2. Cloudflare Workers AI terms/DPA, current subprocessor list, model inference region commitments, logs/abuse monitoring and transfer clauses.
3. Google Gemini API terms/DPA for the actual account/product/plan, data-use and retention terms, support access, regions and transfer clauses.
4. Google OAuth terms and scopes.
5. GitHub Pages terms, support/access and relevant hosting/logging details.
6. Manual payment provider's terms and data flows.
7. Any WhatsApp Business or other support provider terms, if used for learner/guardian communications.

Please identify the exact countries involved, roles of each party, and the legal transfer mechanism/safeguards required for each route.

## 6. Retention and rights handling

Study Space's current terms contain general retention and privacy-request language. The technical review did not verify a complete operational schedule for active records, database backups, authentication/security logs, AI provider logs, GitHub deployment records, IndexedDB caches, payment evidence or support messages.

Please advise on a defensible schedule and the handling of:
- access and copy requests;
- correction;
- deletion/erasure and restriction;
- objections and consent withdrawal;
- guardian requests on behalf of children;
- identity verification for requests;
- records retained for payment, security, legal or dispute reasons;
- backups and provider copies that expire only after a provider cycle.

Please distinguish legal retention duties from operational convenience. Avoid promising immediate deletion from backups or third-party systems unless contractually and technically verified.

## 7. Security and governance evidence

The recent Supabase Security Advisor review reported:
- 77 authenticated-executable SECURITY DEFINER functions;
- 15 RLS-enabled tables without policies;
- a public-schema `pg_net` extension;
- leaked-password protection disabled;
- limited MFA options;
- public/anonymous table grants requiring least-privilege review.

These are triage findings, not a conclusion that a breach occurred. Please advise whether any of these issues create material legal risk and what remediation evidence is required before launch.

The Documents feature is intended to be Founder-only, AAL2-gated and read-only. A Founder live-session positive access test remains outstanding. Manual device accessibility/privacy/cache tests also remain outstanding.

## 8. Owner confirmations required

The Founder must confirm in writing:
- exact legal controller name and legal/business address;
- official privacy contact and complaint/escalation channel;
- data-processing certificate/registration number, issuing authority, scope and validity;
- actual learner age range and all locations served;
- exact payment provider and manual reconciliation workflow;
- whether WhatsApp is used for learner or guardian personal information;
- actual data retention practices and any deletion requests already received;
- whether any analytics/advertising/marketing tags are active in production;
- whether any third-party school, tutor, content or support partner can access learner records;
- whether any learner data has been entered into AI services outside the intended anonymised administrator workflow.

## 9. Requested written deliverables from counsel

Please provide:
1. Written legal opinion or review memorandum identifying applicable legislation and requirements.
2. Marked-up Privacy Notice and Terms & Conditions.
3. Child/guardian consent wording and workflow requirements.
4. Cross-border transfer and processor-contract checklist.
5. Retention and data-subject request recommendations.
6. Security and breach-response recommendations.
7. A clear list of launch blockers and conditions that must be met before publication.
8. Confirmation of which documents, if any, are suitable for public release after amendments.

## 10. Publication control

Until the review is complete:
- keep Privacy Notice and Terms & Conditions drafts unpublished;
- do not claim legal compliance or legal approval;
- do not publish the current data-processing register as a public privacy notice;
- do not enable additional data collection, advertising or analytics;
- do not treat owner approval as a substitute for counsel's written review;
- keep learner accounts and records protected under existing access controls.

**Requested outcome:** a documented, evidence-based Eswatini legal review of the actual deployed Study Space service and its real provider arrangements, not a generic template review.
