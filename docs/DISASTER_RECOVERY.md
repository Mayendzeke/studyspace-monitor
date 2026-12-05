# Study Space Monitor — Disaster Recovery

## Backup design

The repository includes a scheduled GitHub Actions workflow at `.github/workflows/backup.yml`. It runs daily at 02:30 UTC and can also be dispatched manually from the Monitor recovery workspace.

Each run:
1. Dumps the production PostgreSQL database with `pg_dump` in custom format.
2. Enumerates every Supabase Storage bucket and downloads every object using the Storage API.
3. Encrypts the database dump and Storage archive with age before upload.
4. Removes plaintext temporary files.
5. Splits encrypted files into chunks below GitHub's per-asset size limit and publishes them with a checksum manifest as a GitHub Release.
6. Keeps the seven newest encrypted recovery releases and a seven-day workflow manifest artifact.

The repository is public, so release assets are publicly downloadable but remain age-encrypted. This uses GitHub-hosted runners and release storage without adding a paid backup provider. It is a rolling seven-release recovery window, not an independent second-cloud archive.

## Configure once

Use the Founder-only **Operations Center → Integrations → Encrypted backup credentials** form.

Before submitting:
- Create a Supabase PostgreSQL connection URI for the production project. Prefer the Session Pooler URI if the database's direct endpoint is not reachable from GitHub-hosted runners. The URI must identify project `tibcoottzstnqkfpwabk`.
- Copy the production Supabase service-role / secret API key. The integration form verifies it against the Storage API.
- Generate an age identity on a trusted computer and keep the private identity offline:

```sh
age-keygen -o studyspace-backup-identity.txt
```

The command prints a public recipient beginning with `age1`. Enter only that public recipient in Monitor. Never upload or paste the private identity into ChatGPT, Monitor, GitHub, or any online service.

The Founder integration service encrypts the database URI, Storage key and public age recipient to GitHub's repository public key and stores them as GitHub Actions repository secrets. The plaintext credentials are not returned to the browser or written to the Monitor database.

The GitHub fine-grained token must be restricted to `Mayendzeke/studyspace-monitor` and include:
- Actions: read and write
- Secrets: read and write
- Contents: read

The token itself is stored in Supabase Vault. It is never returned after saving.

## Verify backups

After configuring the credentials:
1. Open **Operations Center → Disaster Recovery**.
2. Refresh recovery status and confirm all three encrypted backup secrets are verified.
3. Select **Run encrypted backup now**.
4. Open the linked GitHub Actions run and wait for a successful conclusion.
5. Refresh the recovery workspace and confirm a matching encrypted GitHub Release appears with database parts, Storage parts and the checksum manifest.

A queued or running workflow is not a completed backup. Failed or missing runs must be treated as a backup gap.

## Restore procedure

A restore must first be tested in a separate recovery project. Do not restore over the production project as a routine test.

1. Open one encrypted recovery release linked in **Operations Center → Disaster Recovery**. Download every database part, every Storage part and the checksum manifest into a separate empty directory for that release; do not mix files from different release dates.
2. Reassemble the encrypted streams in filename order, then decrypt using the offline age identity:

```sh
cat studyspace-db-*.part-*.age > studyspace.dump.age
cat studyspace-storage-*.part-*.age > studyspace-storage.tar.gz.age
age -d -i studyspace-backup-identity.txt -o studyspace.dump studyspace.dump.age
age -d -i studyspace-backup-identity.txt -o studyspace-storage.tar.gz studyspace-storage.tar.gz.age
```

3. Restore the database dump into an isolated recovery project using its PostgreSQL connection URI:

```sh
pg_restore --no-owner --no-privileges --dbname "$RECOVERY_DATABASE_URL" studyspace.dump
```

4. Extract the Storage archive and run the guarded restore script against the isolated recovery project:

```sh
mkdir -p storage-backup
tar -xzf studyspace-storage.tar.gz -C storage-backup
SUPABASE_URL="https://RECOVERY_PROJECT_REF.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="$RECOVERY_SERVICE_ROLE_KEY" \
STORAGE_RESTORE_DIR="storage-backup/storage-backup" \
CONFIRM_RECOVERY_RESTORE=YES \
node scripts/restore-storage.mjs
```

The script creates missing buckets, checks existing bucket privacy and upload limits, verifies each object size, and uploads the backed-up objects. It refuses to target the production project unless `ALLOW_PRODUCTION_RESTORE=YES` is explicitly set.
5. Verify authentication, RLS policies, Edge Functions, Storage access, student sign-in, learner records, subscriptions and MIΛ before considering the recovery successful.

The database dump contains Storage metadata, not object bytes; the separate Storage archive is required. The Storage restore script restores bucket configuration and object bytes/content types; custom object metadata is preserved in the encrypted manifest for manual review. Edge Functions, project secrets, Auth provider settings, API keys, custom domains and other project-level settings are not restored by a database dump. Maintain a separate secure configuration inventory for those items.

## Current activation boundary

The workflow is implemented but cannot produce a backup until the Founder supplies the production database URI, Storage service key, GitHub token and age public recipient through the secure setup. The Monitor must display missing credentials or failed runs as unavailable; it must never imply that a backup exists before a successful workflow run.
