# Study Space — Educator Review Workflow

**Current status: NO GAME QUESTION BANK IS APPROVED FOR RELEASE.**

The former 60 starter questions and their expected answers were included in a public repository migration and reviewer document. Treat that entire bank as compromised. It is retired and must not be reused, imported, republished, or used to award XP.

This document intentionally contains no question prompts or answer keys. It is a workflow specification, not a review pack.

## Review scope

New content must be authored as original Study Space practice material and reviewed before publication. Each item must record:

- Subject and skill, language, difficulty, and intended learner age range
- Source/reference and any licence or attribution requirement
- Verified educator identity, professional affiliation, subjects and age ranges reviewed
- Factual or mathematical accuracy, clarity and ambiguity, language quality, age appropriateness, difficulty fit, source quality and accessibility
- Required corrections and a clear approve, revise or reject recommendation
- Final publication decision, approving administrator and timestamp

## Release controls

- New questions remain drafts and are not returned by the Student game catalogue.
- A question is eligible for publication only after a verified educator records an explicit approval.
- A private answer key must be configured separately before publication.
- Answer keys are stored only in `private.studyspace_game_answer_keys`; no Student API, catalogue, start-session response, submission response, client bundle, offline cache or review document may expose them.
- Scoring reads the private answer store on the server. Student submissions never determine their own score or XP.
- XP remains server-authoritative and uses the existing XP ledger. No second balance is permitted.
- Rejected, retired or unreviewed items cannot be issued to learners.
- Educator review does not imply ECESWA endorsement or official syllabus alignment.

## Monitor operating procedure

1. **Register the educator.** In Monitor → Game Content, record their name, professional email, institution, title, subjects and age-band coverage. Record how credentials and affiliation were checked, then use the verification action. Verification is performed by an MFA-verified Monitor administrator and is written to the audit trail.
2. **Create a draft.** Enter the student-facing prompt and metadata separately from the expected answer. Monitor sends the expected answer directly to the restricted answer-key RPC. The answer key is not selected back into the page, exported or placed in the student cache.
3. **Submit for review.** Use the question's review action after the private key is present. The question remains inactive and unavailable to learners.
4. **Record the educator's decision.** After receiving the educator's feedback through the agreed channel, select the verified reviewer, complete every review criterion, record corrections and add a review-evidence reference (for example, the date and reference of a signed review or email thread). Monitor records the administrator who entered the decision.
5. **Publish only after approval.** The database checks reviewer verification, subject expertise, age-band coverage, the explicit approval recommendation, review evidence and the presence of a private answer key. The administrator must have an active Monitor session with MFA assurance level AAL2.
6. **Handle revisions and retirement.** A revise decision leaves the question inactive and editable for correction and a new review. Rejected and retired items remain unavailable to students.

The current workflow records educator reviews entered by the Founder/Monitor administrator; it is not an educator self-service login portal. Keep the underlying correspondence or signed review record in the appropriate private business record system and store only its reference in Monitor. Do not put answer keys or private educator documents in the public repository.

## Reviewer standard

Reviewers should independently assess correctness, ambiguity, grammar, reading level, cognitive demand, fairness of distractors, age suitability, accessibility and source quality. A reviewer may request changes or reject an item. An administrator may not convert a revise/reject recommendation into approval without a new review record.

## Historical content

The previous 60 starter items are permanently retired because their answer material was publicly exposed. Fresh content must be authored and reviewed from scratch.
