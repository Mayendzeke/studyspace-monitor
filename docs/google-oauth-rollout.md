# Google identity integration rollout

## Implemented in this development branch

- Monitor offers Google OAuth sign-in alongside the existing administrator email/password sign-in.
- Monitor account settings lets the currently authenticated administrator link a Google identity to the existing Supabase user.
- The existing Monitor authorization check remains authoritative: the Supabase user must have an active `admin` profile.
- Mandatory Supabase TOTP MFA remains required after either sign-in method.
- Student account security lets an authenticated learner link a Google identity to the existing Supabase user.
- Student access offers Google sign-in for an already-linked identity. A Google-created profile without an existing StudySpace Student ID is denied learner workspace access; it is not silently treated as an enrolled learner.
- Existing Student ID/password authentication and enrolment are unchanged.

## Supabase configuration required (manual, not performed by this branch)

1. In Supabase Dashboard → Authentication → Providers, enable Google.
2. Create a Google OAuth client in Google Cloud Console.
3. Set the Google authorised redirect URI to:
   `https://tibcoottzstnqkfpwabk.supabase.co/auth/v1/callback`
4. Add these Supabase Site URL / redirect allow-list entries:
   - `https://mayendzeke.github.io/planner/`
   - `https://mayendzeke.github.io/studyspace-monitor/`
   - The exact local development origins used by the maintainers, if required.
5. Enter the Google client ID and client secret only in Supabase Dashboard. Never commit either value to the repository or expose them as Vite variables.
6. Start with OpenID Connect identity scopes only (`openid email profile`). Drive and Calendar scopes must be requested separately, only when the student/admin enables those features.

## Explicitly not enabled by this change

- New student self-registration using Google is not enabled yet. It requires a dedicated completion path that validates date of birth, the minimum age, guardian consent for under-18 learners, Student ID generation, enrolment capacity, terms acceptance and the exact 168-hour trial rules before activating the learner.
- Google Drive backup, Docs, Sheets and Calendar data access are not enabled yet. These need separate least-privilege consent, token lifecycle handling, storage ownership rules and backup/restore tests.
- No Supabase provider settings, production secrets, database schema, Edge Functions or production deployment are changed by this frontend branch.

## Production acceptance checks

- Existing email/password sign-in still works.
- A previously linked Google identity resolves to the same Supabase user ID and existing StudySpace profile.
- An unlinked Google account cannot enter Monitor or a learner workspace without the correct existing role/profile.
- Monitor administrator role and TOTP MFA checks pass after Google OAuth.
- Learner account status, guardian verification, Student ID and subscription/trial records remain unchanged.
- Disconnect/revocation and OAuth error cases are handled without deleting the StudySpace account.
