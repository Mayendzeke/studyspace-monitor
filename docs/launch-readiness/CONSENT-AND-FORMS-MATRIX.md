# Study Space Consent & Forms Matrix

| Surface | Current source evidence | Required treatment | Evidence still required |
|---|---|---|---|
| Student sign-up / onboarding | StudentAccess collects learner name, date of birth, sex and credentials; under-18 registration is submitted with termsAccepted=false and the server returns pending_guardian_verification. Google registration follows a similar pending state. The sex field is mandatory and is locked after registration. | Keep pre-consent registration data to the minimum necessary to establish eligibility and request guardian approval; do not expose the learning workspace, academic profile, AI or other substantive processing until approval. Document a specific purpose and necessity for collecting sex, or remove it from the sign-up requirement if no legitimate service need exists. | Obtain legal advice on whether the minimum pending-registration processing itself is permitted before prior parental consent under DPA s.29(a); identify the purpose/legal basis for sex data, verify server-side data minimisation, pending status and deletion if consent is refused or expires. |
| Google registration | GoogleRegistrationPage and OAuth linking exist | Explain Google identity data; request minimal OAuth scopes; link only after user action | Verify scopes, OAuth consent and account-link edge cases |
| Guardian consent | GuardianConsentPage requires guardian name, relationship, phone and terms acceptance; optional testimonial marketing checkbox is unchecked by default | Keep optional testimonial permission separate, unchecked, specific and withdrawable | Verify guardian authority and server audit record; avoid overcollection |
| Terms acceptance | TERMS_VERSION and role/name fields exist. The generic in-app re-acceptance gate exposes an adult-learner / parent-guardian role selector. | Adults accept personally; under-18 learners must use a guardian-authenticated acceptance path, not self-select the parent/guardian role. Keep v9 unchanged until the guardian re-acceptance flow is aligned. | Inspect backend RPC and prove actor identity, guardian authority, version, purpose and timestamp are validated and stored. Do not issue a new Terms version until this is verified. |
| Subscription / payment | Manual MoMo reference workflow | Show plan amount, duration, payment number, reference instructions, one-off/no-auto-renew and refund link | Inspect every price card and payment confirmation UI |
| Contact form (website) | Form opens prefilled mailto; page says no form data is stored | Explain that the user's email app opens and user chooses whether to send | Verify no third-party form submission or hidden network request |
| Testimonial submission | Testimonial features and marketing controls exist | Separate publication permission from platform terms; obtain guardian permission for minors; do not pre-check | Verify consent scope, name/photo choice, withdrawal and approval evidence |
| Newsletter / promotional email | Live email marketing provider not confirmed | No marketing without optional consent and one-click unsubscribe | Confirm whether any list/provider exists; if none, do not collect marketing consent |
| Privacy / deletion request | StudentAccountSecurity now has a manual email/WhatsApp privacy-request intake panel; no automated backend request or deletion orchestration exists | Authenticated request; guardian route for minors; status updates and lawful-hold handling | Implement secure request table, Monitor queue, backend deletion job and audit trail |

## Children’s data — specific legal control

The Data Protection Act, 2022 includes data related to children within the definition of sensitive personal information (s.2), prohibits processing sensitive personal information unless specifically permitted (s.22), and includes prior parental consent for a child subject to parental control as one ground for processing (s.29(a)). The public enrolment flow currently creates a pending registration before guardian approval. Obtain Eswatini legal advice on the limited processing needed to issue and administer the guardian invitation; keep it strictly limited, do not activate learning features, and do not send learner content to AI providers until guardian approval is recorded. Verify the guardian approval record and the exact legal basis before publication.

Official Act: https://gov.sz/images/ICT/DATA-PROTECTION-ACT.pdf

## Consent implementation rules

- Required terms, guardian approval, optional testimonial permission and optional marketing permission are separate decisions.
- Optional checkboxes are unchecked by default and do not affect account approval or paid access.
- Record consent version, exact purpose, affirmative action, actor role, timestamp and relevant learner/account ID.
- Do not record passwords, full payment credentials or unnecessary identity documents in consent logs.
- Cookie consent is not a substitute for guardian approval or the lawful basis for core education processing.
- Do not infer marketing consent from account creation, payment or guardian verification.
- Withdrawal must be as easy as giving optional consent.
