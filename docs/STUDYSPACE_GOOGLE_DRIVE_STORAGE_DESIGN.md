# Study Space Google Drive Storage Vault

Status: Drive integration and Monitor file-management workflows implemented and deployed; bulk content migration and full restore acceptance remain staged.
Last verified against deployed source and live database inventory: 19 December 2026.

## Current implementation status

- The deployed `google-drive-vault` Edge Function supports Founder-only OAuth connection/status checks, Drive access checks, folder listing and provisioning, upload finalisation, registered-file listing and registered-file download.
- The function uses the narrow `drive.file` scope and keeps OAuth refresh-token material in the Supabase-backed secret vault. Founder operations require a valid authenticated session and AAL2.
- Registered file operations retain PostgreSQL metadata and ownership checks; Drive remains a file provider, not the authority for learner permissions or application records.
- The Monitor UI includes a verified file register, refresh controls, upload/download workflows and folder status.
- The integration's automated tests and deployment checks have passed on the current main branch. This confirms code deployment, not a fresh live credential check or proof that every file has been migrated.
- The live `studyspace_storage_files` register currently has two 322,346-byte entries with the same SHA-256 digest for `The Girl Who Borrowed the Stars.pdf`; one filename is malformed. These are two registered Drive copies, not a source-storage migration. Do not delete or rename either until the Founder verifies which record is retained.
- `google-drive-vault` v8 has no source-Storage migration action. Its supported operations are Founder-only connection/status/check, folder listing/provisioning, manual file upload/finalisation, registered-file listing and Founder download. `StudentLibrary` still obtains assigned-resource bytes through a short-lived signed Supabase Storage URL. There is no learner-authorized Drive streaming path or provider switch in production, so the Drive vault is not yet a replacement origin for assigned Student resources.
- A read-only production inventory on 19 December found 16 `studyspace-resources` objects (36,404,492 bytes) and 2 `studyspace-avatars` objects (1,613,982 bytes), for 18 objects and 38,018,474 bytes in total. The paths do not all represent the same sensitivity class: 13 resource objects (14,231,904 bytes) are under learner-owned `personal/` paths and must remain in private Supabase Storage; 2 avatar objects (1,613,982 bytes) belong to active learner profiles and must also remain in Supabase; 3 resource objects (22,172,588 bytes) are under an active administrator's `resources/` path, each has a matching `learning_resources` row and an assignment record. Those 3 are administrator-authored shared-resource review candidates, not automatically approved migration items: the live records do not carry an explicit rights/approval flag. Keep them in Supabase until source rights, curriculum suitability and approval are confirmed. The currently approved migration set is therefore zero. This corrects the earlier 18 December note that described every object as learner-scoped.
- Future Drive uploads should be limited to new, approved, non-personal reading-library source files, approved media and encrypted operational archives. Classify ownership and sensitivity before upload; verify each object before changing any application reference.
- A successful encrypted backup workflow is not a substitute for an isolated restore drill. Record the restore result separately before declaring disaster-recovery readiness.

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
- After the PR is approved and deployed, set these Supabase Edge Function Secrets: `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, and `GOOGLE_DRIVE_CALLBACK_URL` (the exact callback URI above). Never put the client secret in GitHub or frontend variables.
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

1. **Preparation:** inspect existing Storage inventory, file categories, sizes and current access policies. No changes to live files.
2. **Connection:** configure Google Cloud OAuth and connect the secondary account. Confirm the returned account identity and granted scope.
3. **Pilot acceptance:** verify the configured Drive folders and at least one non-sensitive sample file through the live Monitor connection. Test checksum/integrity, download, unauthorised access denial, reconnect and token refresh. Do not treat deployment tests alone as live provider acceptance.
4. **Integration:** add Monitor storage management UI and provider-neutral file operations. Test Student read paths and offline cache without changing existing file references.
5. **Migration:** move eligible existing resources in small batches, verify every copy, then switch each metadata reference. Keep Supabase originals during a rollback window.
6. **Operations:** add quota monitoring, failed-upload retry, audit history, backup retention and restore drills.

No production migration or existing file deletion is authorised by this design document. Implementation must preserve existing learner access and be verified before rollout.
