# Study Space Google Drive Storage Vault

Status: architecture approved; Google Drive OAuth and read-only API access verified on 2026-12-16. File and folder operations are not yet implemented.
Implementation branch: staged follow-up PRs from main.

## Goals

Use the founder's secondary Google account as a low-cost, dedicated file vault while keeping Supabase as the authoritative application database. This is a staged migration: existing Supabase Storage objects remain available until each object has been copied, verified and switched safely.

## System boundaries

### Supabase remains the source of truth

Keep in PostgreSQL and Supabase Auth:
- learner and guardian identities, profiles, permissions and consent;
- subscriptions, payment references, XP, progress, attendance and activity;
- assessments, learner-visible question content, private answer keys and marking;
- file metadata, ownership/assignment, access policy, checksums and provider references;
- OAuth connection status and encrypted token material.

Never move learner credentials, private answer keys, access-control decisions or operational state into Google Drive.

### Google Drive is a file provider

Use the secondary Google account for approved large, non-sensitive content:
- reading-library source files and published books;
- approved learning PDFs, diagrams and teaching resources;
- non-personal media and generated content;
- encrypted database backup archives and operational exports.

Do not put raw student/guardian records, identity documents, private learner uploads, access PINs, passwords, answer keys or unencrypted database dumps in this Drive account. Keep personal learner files in the existing private Supabase Storage bucket unless a separately assessed, consented design is approved.

### Client devices

Use the existing IndexedDB/PWA cache for explicitly downloaded or recently used learning files. Cache entries must retain provider-neutral file IDs and metadata; cache eviction must never delete the cloud original.

## Google authorization

- Create a Google Cloud project owned by the dedicated storage account and enable Google Drive API.
- Configure the OAuth consent screen and a Web application OAuth client.
- Request the narrow `https://www.googleapis.com/auth/drive.file` scope only. This allows Study Space to create and manage files it creates or files explicitly opened/shared with the app; it does not grant unrestricted access to the account's entire Drive.
- Use the authorization-code flow with single-use state and PKCE (S256), offline access and explicit consent for the refresh token.
- Register this exact redirect URI in Google Cloud: `https://tibcoottzstnqkfpwabk.supabase.co/functions/v1/google-drive-vault`.
- The user signs in and grants consent directly on Google's page. Study Space never receives or stores the Google password.
- The deployed `google-drive-vault` Edge Function is configured with the OAuth credentials and callback URL. Never put the client secret in GitHub or frontend variables.
- For the first pilot, an External OAuth app in Testing mode can authorise only listed test users; Google expires those authorisations and refresh tokens after seven days when Drive scopes are requested. Treat Testing as temporary and plan the required Google app verification/publishing steps before relying on unattended long-term access.
- Store refresh tokens through the existing Monitor credential-vault RPCs backed by Supabase Vault. Never place plaintext tokens in application tables or logs.
- Provide disconnect/revoke, token refresh, expiry/error state and reconnect flows.

## File lifecycle

1. An authorised Monitor action creates a file record in PostgreSQL with category, owner, visibility, expected MIME type, size limit and lifecycle state.
2. The storage manager validates category and policy, computes SHA-256 and applies safe compression only where appropriate. Never lossy-compress source manuscripts or overwrite the only original.
3. For large files, the server initiates a Drive resumable upload. The browser streams bytes to the short-lived resumable session URL; the OAuth access token stays server-side. Do not log or persist the session URL.
4. The server confirms Drive file ID, size and MIME type, downloads/verifies the stored bytes or equivalent checksum, and only then marks the record as ready.
5. PostgreSQL stores provider, Drive file ID, original/stored sizes, MIME type, SHA-256, compression format, version, category, status and timestamps.
6. Reads are authorised by Supabase RLS/application policy. A protected Edge Function streams the file from Drive after checking the signed-in user's access. Do not create public Drive links or change file sharing to anyone-with-link.
7. Failed uploads remain pending and are retried idempotently. Replacements create a new version; delete/retention actions are audited.

## Storage provider abstraction

Define a provider-neutral interface (initially Supabase Storage and Google Drive) for upload, download/stream, delete, metadata and health checks. A file record must not require the UI to know the provider. Migration is copy -> checksum verify -> switch metadata -> observe -> optional old-copy retirement. Never delete the old copy before successful verification and a recovery window.

## Suggested Drive folder layout

- Study Space Vault/
  - 01 Reading Library/
  - 02 Learning Resources/
  - 03 Approved Media/
  - 04 Encrypted Backups/
  - 05 Monitor Archives/
  - 06 Recovery and Versions/

Folders are organisational only; PostgreSQL metadata and RLS remain authoritative.

## Quotas and cost controls

- Treat the standard Google account's 15 GB as shared across Drive, Gmail and Photos, not 15 GB guaranteed exclusively for Study Space.
- Maintain configurable warning thresholds (70%, 85%, 95%) and stop new archival uploads before exhaustion; never silently delete content.
- Keep large media out of the initial rollout. Compress text and eligible PDFs/images; do not recompress already-compressed files.
- Retain only defined backup generations and test restore procedures.
- Google Drive is a low-cost archive/file origin, not a high-volume CDN. Use PWA caching, request limits and authenticated streaming.

## Database design (implementation target)

The initial connection metadata and short-lived OAuth state tables live in the `public` schema with RLS enabled and all direct anon/authenticated/PUBLIC privileges revoked; only `service_role` can access them. Refresh tokens are stored separately in Supabase Vault using the existing Monitor secret-management RPCs. Future file metadata and append-only event tables follow the same least-privilege model. Do not expose token material or create a broad SECURITY DEFINER function in the public schema.

## Rollout and acceptance gates

1. **Preparation — completed:** inspected the six private Supabase Storage buckets, current access policies, learner personal-resource tables and quota/reservation workflow. No live learner files were changed.
2. **Connection — completed:** connected the dedicated Google account and verified the `drive.file` scope, Vault credential round-trip, refresh-token validation and a read-only Drive API request. The connection check did not create, upload, edit, move, share or delete files.
3. **Folder provisioning — next:** implement a Founder-only, MFA-gated, idempotent action to create the approved Drive folder structure and save folder IDs in service-role-only metadata. The action must require an explicit click in Monitor; deployment alone must not create folders.
4. **Pilot — pending:** after the Founder explicitly starts folder provisioning, upload one non-sensitive sample PDF. Verify SHA-256, download, unauthorised-access denial, reconnect and token refresh.
5. **Integration — pending:** add authenticated server-side file operations and Monitor controls. Test Student read paths and offline cache without changing existing file references.
6. **Migration — pending:** move eligible shared resources in small batches, verify every copy, then switch metadata references. Keep Supabase originals during a rollback window.
7. **Operations — pending:** add quota monitoring, failed-upload retry, audit history, backup retention and restore drills.

No production migration or existing file deletion is authorised by this design document. Implementation must preserve existing learner access and be verified before rollout.
\n\n## Verified implementation state (2026-12-16)\n\n### Google Drive connection\n\n- The dedicated Google account is connected and its Drive API access was verified through a read-only `files.list` request.\n- The OAuth refresh token is stored in Supabase Vault, not in application tables. The server-side Vault read function was corrected to return `decrypted_secret`; the earlier connection-verification failure was caused by selecting the encrypted `secret` column.\n- The deployed `google-drive-vault` function currently supports `connect`, `status` and `check` only. It does not yet implement folder creation, upload, download, file listing for management, deletion or migration.\n- The Monitor panel exposes connection, reconnect and read-only verification controls. It does not yet expose file-management controls.\n\n### Storage boundaries confirmed\n\n- Existing learner personal resources continue to use the private `studyspace-resources` Supabase bucket and the existing quota reservation/completion flow.\n- Student cloud sync reads and writes learner personal-resource metadata in `learner_personal_resources`; this workflow must not be redirected to Google Drive.\n- Supabase remains authoritative for identities, permissions, subscriptions, progress, assessments, private answer keys, file metadata and access decisions.\n- No Drive folders or files have been created by the verification work. No existing Supabase Storage objects have been migrated or deleted.\n\n### First implementation boundary\n\nThe first code stage is limited to safe, idempotent Drive folder provisioning plus service-role-only folder metadata and an append-only audit record. Actual folder creation will happen only after the Founder uses an explicit Monitor action. Upload/download and student-facing integration remain separate later stages.\n