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

1. Reuse the existing Study Space Google Cloud project (the project already used for Study Space AI services); do not create a second project unless the existing one is inaccessible.
2. Open Google Auth Platform → Branding. Set the app name to **Study Space**, add the Study Space support email, and add the public privacy-policy URL `https://mayendzeke.github.io/studyspace-website/privacy.html`.
3. Open Google Auth Platform → Audience. Configure the audience as **External**. Keep the app in **Testing** while validating; add the test accounts that will run the first end-to-end checks. Publish only after the Google verification requirements are satisfied.
4. Open Google Auth Platform → Data Access. Request only `openid`, `email` and `profile`. Do not request Drive, Gmail, Calendar, Contacts, Docs or Sheets scopes for basic sign-in.
5. Open Google Auth Platform → Clients → Create client → **Web application**. Name it **Study Space Web**.
6. Under **Authorized JavaScript origins**, add:
   - `https://mayendzeke.github.io`
   Do not add the app path or trailing slash to this origin.
7. Under **Authorized redirect URIs**, add exactly:
   - `https://tibcoottzstnqkfpwabk.supabase.co/auth/v1/callback`
8. Create the client and copy its **Client ID** and **Client Secret**. Store them securely; never commit them to GitHub, put them in Vite environment variables, or send the secret in chat.
9. In Supabase Dashboard → Authentication → URL Configuration, set the Site URL to `https://mayendzeke.github.io/planner/` and allow these redirect URLs:
   - `https://mayendzeke.github.io/planner/`
   - `https://mayendzeke.github.io/studyspace-monitor/`
   - Exact localhost callback URLs only while local development is in use.
10. In Supabase Dashboard → Authentication → Providers → Google, enable Google and paste the Client ID and Client Secret, then save.
11. Only after the provider is saved should the repository variable `VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED=true` be enabled in the relevant GitHub repositories. Keep it false until the full OAuth flow is tested.
12. Enter the Client ID and Client Secret only in the Supabase provider configuration. Never place the secret in frontend code or GitHub Actions variables.
13. Keep Drive, Docs, Sheets and Calendar disconnected for this first sign-in release. Those integrations need a separate, explicit consent flow and separate privacy review.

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
