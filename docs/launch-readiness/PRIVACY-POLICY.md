# Study Space Privacy Policy

**Status:** Draft for operational verification and Eswatini legal review  
**Version:** 2.0-draft · **Last reviewed:** 2 December 2026  
**Effective date:** [INSERT PUBLICATION DATE]

## 1. Who is responsible

Study Space ("Study Space", "we", "us") operates an education-focused website, student application and private administration workspace from Ezulwini, Eswatini. **Confirmed 2 December 2026:** The controller is **Ayanda Zwane**, an individual and sole operator providing the Study Space service under that trading name. Formal business registration is pending. Study Space is not represented as a separate registered company.

- Business address: [CONFIRM REGISTERED / SERVICE ADDRESS]
- Privacy and support email: ayandaagustozwane@gmail.com [REPLACE WITH VERIFIED PRIVACY INBOX IF DIFFERENT]
- WhatsApp support: +268 7994 0955
- Support hours: [CONFIRM DAYS, HOURS AND TIME ZONE]

The Monitor is an owner/admin workspace. It is not a student-facing product. Access is restricted to authorised administrators and must remain protected by authentication and multi-factor authentication.

## 2. People and age rules

Study Space is designed for learners aged **9 and above**. A learner under 18 must complete the applicable parent/guardian verification process before their student account is approved. We do not treat a tick-box by a child as a substitute for guardian verification where guardian approval is required.

The Data Protection Act, 2022 treats data related to children as sensitive personal information. Processing must therefore have a specific permitted basis under the Act, including prior parental consent where applicable. The pending registration process is intended to collect only the minimum details needed to establish age eligibility and obtain guardian approval; the learning workspace and AI features remain locked until approval. The legal basis and necessity of any minimum pre-consent registration data are being reviewed before publication.

A parent or legal guardian may contact us to exercise rights on behalf of a child, subject to reasonable identity and authority checks. Do not send identity documents or sensitive information over ordinary WhatsApp unless we provide a secure, appropriate method.

## 3. Information we collect

The categories actually collected depend on the features used and the configuration in production. They may include:

- **Account and authentication:** name/preferred name, email address, Student ID, authentication identifiers, sign-in method and security/session records. Google sign-in may provide the Google account identifier, display name and verified email; Study Space does not receive the Google password.
- **Age and guardian verification:** date of birth or age eligibility result, the sex field currently requested during registration, guardian name/contact details, relationship, approval status, verification timestamps and evidence needed to document the approval process. The necessity and lawful basis for collecting the sex field are under review; it should be removed if no specific service purpose justifies it. Collect only the minimum evidence required.
- **Education profile:** school/institution, education level, curriculum, subjects, timetable, learning goals and learner-selected preferences.
- **Learning activity:** planner tasks, attendance/session records, assignments, assessment responses, marks, progress, saved materials and study history.
- **User content and communications:** notes and files uploaded, messages, feedback, support requests and prompts or attachments submitted to MIΛ.
- **Payments and subscriptions:** plan selected, amount, payment reference (including Student ID where used), transaction/verification status, dates and support records. Current MoMo payments are manually verified; Study Space should not collect or store a mobile-money PIN or banking password.
- **Technical and usage data:** browser/device information, IP/log data where available, error and security events, PWA/cache state and essential local storage/session tokens.
- **Consent and preference records:** terms version, guardian approval record, optional marketing choice, cookie/tracking preference and timestamp/version where those controls are implemented.

We should not collect identity numbers, precise location, contacts, advertising identifiers, biometric data or unrelated sensitive information unless a documented feature need and lawful basis have been approved.

## 4. Why we use information

We use information only for purposes connected to operating the education service:

1. Create, authenticate and secure accounts.
2. Apply age eligibility and guardian verification.
3. Provide study planning, educational resources, assessments, learning support, messaging and progress features.
4. Personalise learning using the learner's selected school, level, subjects and preferences.
5. Process and manually verify subscriptions and resolve payment issues.
6. Respond to support, safeguarding, privacy and account requests.
7. Maintain service reliability, prevent abuse, investigate incidents and comply with applicable law.
8. Send service and account notices. Marketing messages, if introduced, require a separate optional choice and an effective unsubscribe mechanism.

We do not sell personal information. We do not use children's learning information for behavioural advertising.

## 5. Lawful bases

Depending on the feature and context, processing may be necessary to provide the service requested or perform an agreement; comply with a legal obligation; protect users and the platform through proportionate security and fraud-prevention interests; or meet a consent requirement. Where consent is the required basis, it must be freely given, specific, informed and withdrawable. Optional cookie/marketing consent is not the legal basis for core account, learning or payment processing. The exact lawful basis for each data category must be recorded in the internal data map and reviewed for children's data.

## 6. MIΛ and AI processing

When a learner submits a question, prompt, image, file or other content to MIΛ, the content and relevant educational context may be sent to the AI model provider configured for that feature (currently described in the in-app Terms as Cloudflare Workers AI using the Gemma model for learner-facing MIΛ, subject to production verification). The provider may process the request on systems outside Eswatini.

AI output can be incomplete, biased or wrong. MIΛ is a study aid, not a replacement for a teacher, guardian, professional adviser or emergency service. Learners should not submit passwords, private family information, identity documents or other sensitive personal information to MIΛ.

Before launch, Study Space must verify the exact AI provider/model, data-processing terms, retention/training settings, region, subprocessors and whether uploaded files are retained by the provider. If the provider changes, this notice and the internal provider register must be updated.

## 7. Service providers and disclosures

We may share the minimum information needed with service providers that operate the platform, including:

- **Supabase:** authentication, database, application services and file storage.
- **Google:** Google OAuth sign-in and, only where enabled and separately authorised, the relevant Google service.
- **AI model provider:** processes learner prompts and relevant context when MIΛ is used.
- **GitHub Pages:** public website hosting; website requests may be processed by the hosting provider.
- **MTN MoMo:** payment is made by the customer directly through the mobile-money service; Study Space manually verifies the supplied reference.
- **Other providers:** [LIST ANY LIVE EMAIL, ANALYTICS, CRASH REPORTING, CAPTCHA, CDN, PUSH NOTIFICATION OR SUPPORT PROVIDERS BEFORE PUBLICATION].

We do not authorise service providers to use learner information for their own advertising. Provider names, purposes, locations, retention settings and contracts must be recorded in the internal Third-Party Services Register. We may disclose information where required by law, to protect users or the service, or in connection with a lawful business transfer.

## 8. International transfers

Some providers may store or process information outside Eswatini. Before enabling a provider or changing hosting regions, Study Space must assess the destination, contractual safeguards, security controls and applicable transfer requirements under the Eswatini Data Protection Act, 2022 and any other law that applies.

## 9. Storage, security and access

We use access controls and technical measures intended to protect information, including authenticated access, administrator MFA, role-based permissions, database access policies, encrypted connections and provider security features. No internet service can guarantee absolute security. If a personal-data breach occurs, we will assess it, document the response and notify the competent authority and affected individuals where required by applicable law.

The Monitor must be restricted to the owner/authorised administrators. Service-role keys, private credentials and secrets must never be included in browser code, public repositories or downloadable documents. Production database tables and storage buckets must be checked for least-privilege Row Level Security (RLS), and backups must be protected.

## 10. Retention

We retain information only for as long as needed for the stated purpose, account operation, safeguarding, dispute handling, security, legal obligations and legitimate recordkeeping. Exact periods must be approved and configured before launch:

| Record | Proposed retention rule — confirm before publication |
|---|---|
| Active account/profile | While account is active |
| Deleted account data | Delete or irreversibly de-identify within [30] days, except lawful holds/backups |
| Guardian approval record | [CONFIRM PERIOD] after account closure |
| Payment and accounting records | [CONFIRM STATUTORY PERIOD] |
| Security/audit logs | [90] days unless an incident/legal hold requires longer |
| Support requests | [24] months after closure |
| Backups | Rolling deletion within [30–90] days |
| AI provider prompts/files | Provider-specific; verify and document before launch |

These are proposed operational targets, not a statement of periods already configured. Backups and provider-side copies may take additional time to expire.

## 11. Your rights and choices

Subject to applicable law, you or an authorised guardian may ask us to:

- confirm whether we process personal information about you;
- access a copy of relevant information;
- correct inaccurate or incomplete information;
- delete information where the law permits;
- restrict or object to certain processing;
- withdraw optional consent without affecting earlier lawful processing;
- receive a portable copy of information where the right applies;
- challenge automated profiling or decisions and request human review where applicable;
- stop optional marketing messages; and
- raise a complaint with the competent data protection authority.

Contact **ayandaagustozwane@gmail.com** or WhatsApp **+268 7994 0955**. We may request proportionate information to verify identity or guardian authority. The EDPA public rights webpage states a 30-day response period for access and erasure requests and one calendar month for rectification. Section 20(5) of the Data Protection Act, 2022 separately requires the controller to notify the outcome of a section 20(1) correction/deletion request within 14 days. Because these official statements are not fully aligned, Study Space will conservatively target an outcome notification within 14 days for section 20 correction/deletion requests and 30 days for access requests until Eswatini counsel or the regulator clarifies the applicable calculation and exceptions. See https://www.edpa.org.sz/RegulatoryFrameworks.html and https://gov.sz/images/ICT/DATA-PROTECTION-ACT.pdf.

## 12. Cookies, local storage and similar technologies

The apps may use essential browser storage for authentication/session continuity, security, offline/PWA operation, local learning data and interface preferences. The public website may load external fonts and images. Non-essential analytics or advertising technologies must remain disabled until the required consent has been obtained. See the separate Cookie & Local Storage Policy.

## 13. Email and marketing

Operational messages (such as account security, guardian verification, payment status and service changes) are necessary service communications. Promotional email or WhatsApp marketing is optional, must not be bundled with account creation or guardian consent, and must include a working unsubscribe/opt-out method. Do not launch marketing email until a sender, suppression list and unsubscribe workflow have been tested.

## 14. Changes and contact

We may update this policy when the service, providers or legal requirements change. We will publish the new version and highlight material changes. The version and effective date shown above identify the current notice.

**Privacy contact:** Ayanda Zwane, individual and sole operator of Study Space · Ezulwini, Eswatini · formal business registration pending  
Email: ayandaagustozwane@gmail.com · WhatsApp: +268 7994 0955

*This is a product-policy draft, not legal advice. Have an Eswatini-qualified privacy/legal professional verify the lawful bases, children's consent, international transfers, retention periods, processor contracts and rights process before publication.*
