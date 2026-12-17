# Study Space encrypted backup and recovery runbook

This runbook covers scheduled encrypted PostgreSQL, Auth, Vault, and Supabase Storage backups in **Study Space Monitor**, including recovery into a separate Supabase project.

## Current operating model

- The workflow runs daily at 02:30 UTC and can also be started manually from GitHub Actions.
- The database is exported with the Supabase CLI into roles, schema, data, and migration-history SQL files.
- Supabase-managed Auth tables are handled separately: user records and provider identities are exported; live sessions and temporary authentication tokens are intentionally excluded.
- Vault secrets are exported in decrypted form only into the temporary runner workspace, converted into `vault.create_secret()` statements, and then encrypted in the age archive. Recovery re-encrypts them with the destination project's own Vault key.
- Every Supabase Storage bucket and object is exported separately.
- Database and Storage archives are encrypted with **age** before publication.
- Encrypted backup parts, a metadata manifest, and a separate `SHA256SUMS` file are published as a GitHub Release. The workflow retains the latest seven backup releases.
- Supabase CLI is pinned to **2.122.1** and age to **1.4.0**.
- The age **private identity must remain offline**. Only the matching public recipient is stored in GitHub.
- The database export and Storage object export run sequentially, not as one atomic snapshot. Schedule backups during a quiet period where practical; the restore drill must check for missing objects and orphaned metadata.

**Important format distinction:** releases created by the earlier workflow contain a raw PostgreSQL custom-format dump. The revised recovery procedure applies only to releases whose manifest says `database_format=supabase_cli_sql_auth_vault_archive_encrypted_age`. Do not treat an older release as a verified managed-Supabase restore point.

## Required GitHub Actions configuration

Open **Settings → Secrets and variables → Actions** in the Study Space Monitor repository:

https://github.com/Mayendzeke/studyspace-monitor/settings/secrets/actions

| Name | Type | Value |
|---|---|---|
| `VITE_SUPABASE_URL` | Repository variable | `https://tibcoottzstnqkfpwabk.supabase.co` |
| `SUPABASE_DB_URL` | Repository secret | Production PostgreSQL connection URI |
| `SUPABASE_SERVICE_ROLE_KEY` | Repository secret | Production server-side `service_role` key |
| `BACKUP_AGE_RECIPIENT` | Repository secret | Public age recipient beginning with `age1` |

Never put secret values in source code, issues, pull requests, logs, or chat.

### PostgreSQL connection URI

In the production Supabase dashboard, open **Connect → Session pooler**. Copy the connection string exactly as shown, replace its password placeholder locally, and use port **5432** and database `postgres`. The username should be `postgres.tibcoottzstnqkfpwabk`; copy the pooler hostname from the dashboard rather than constructing it. Do not use the Transaction pooler on port 6543. See the [Supabase database connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres).

### Storage key

In production Supabase, open **Project Settings → API Keys** and copy the server-side `service_role` key. Store it only as the GitHub Actions secret `SUPABASE_SERVICE_ROLE_KEY`. It bypasses Row Level Security and must never be used in a browser, committed file, or chat.

### Age encryption identity

The workflow pins **age v1.4.0**. The private identity is stored locally at:

`%USERPROFILE%\StudySpaceBackup\studyspace-backup-identity.txt`

Keep it offline in a secure location, with a second protected copy stored separately. Never upload, commit, or send it. Only the matching public recipient belongs in GitHub.

## Run and verify a backup

1. Open the repository's Actions tab and select **Study Space Database Backup**.
2. Select **Run workflow** on `main`.
3. Confirm the job passes credential validation, the five Supabase CLI database exports, Auth/Vault export, Storage export, encryption, and release publication.
4. Open the generated `studyspace-backup-YYYYMMDDTHHMMSSZ` release.
5. Confirm it contains database `.age` parts, Storage `.age` parts, a `.manifest.txt`, and a `.SHA256SUMS` file.
6. The metadata manifest records Auth user, Auth identity, and Vault secret counts. Download all encrypted assets and both verification files to a trusted local folder. Keep a separate off-site copy.

## Isolated restore target

**Never point these restore commands at production.** The current drill target is the separate project `ndzdyjlufxlnkdktgntr`, named **Study Space Restore Test**. Before connecting, verify the project reference in the URL and confirm you are on that project's **Connect** panel.

The target project has been checked and is currently empty: no public tables, no migration records, no Auth users, and no Storage objects. Its Auth table columns match the production Auth table columns for `auth.users` and `auth.identities`.

## Isolated database restore (Windows PowerShell)

### 1. Verify downloaded encrypted parts

Open PowerShell in the folder containing the downloaded release assets:

```powershell
Get-Content .\studyspace-*.SHA256SUMS
```

For each listed file, calculate the local hash and compare it character-for-character with the corresponding SHA256SUMS entry:

```powershell
Get-FileHash .\studyspace-db-*.part-*.age -Algorithm SHA256
Get-FileHash .\studyspace-storage-*.part-*.age -Algorithm SHA256
```

Do not continue if any hash differs or any part is missing.

### 2. Reassemble parts

For a single `part-00.age` file:

```powershell
Copy-Item .\studyspace-db-*.part-00.age .\studyspace-db-combined.age
Copy-Item .\studyspace-storage-*.part-00.age .\studyspace-storage-combined.age
```

If an archive has multiple parts, concatenate every part in numeric order using Command Prompt's binary copy, for example:

```powershell
cmd /c copy /b studyspace-db-TIMESTAMP.part-00.age+studyspace-db-TIMESTAMP.part-01.age studyspace-db-combined.age
```

Replace `TIMESTAMP` with the exact release timestamp and include every part in order. Repeat for Storage if it is also split.

### 3. Decrypt locally

Use the age identity file already stored on this machine. Do not paste its contents into chat or GitHub.

```powershell
age.exe --decrypt --identity "$env:USERPROFILE\StudySpaceBackup\studyspace-backup-identity.txt" --output .\studyspace-db.tar.gz .\studyspace-db-combined.age
age.exe --decrypt --identity "$env:USERPROFILE\StudySpaceBackup\studyspace-backup-identity.txt" --output .\studyspace-storage.tar.gz .\studyspace-storage-combined.age
```

If decryption fails, stop. Do not change the identity or overwrite any backup files.

### 4. Extract and inspect the database archive

```powershell
New-Item -ItemType Directory -Force .\db-restore | Out-Null
tar -xzf .\studyspace-db.tar.gz -C .\db-restore
Get-ChildItem .\db-restore
```

The archive must contain `roles.sql`, `schema.sql`, `data.sql`, `history_schema.sql`, `history_data.sql`, and `auth_and_vault.sql`. The `auth_and_vault.sql` file contains password hashes and decrypted Vault secret values represented as SQL statements. Keep this extracted file private; never upload it or print its contents.

### 5. Restore to the isolated test database

In the **Study Space Restore Test** dashboard, open **Connect → Session pooler**. Copy the connection URI locally. It must use port 5432 and database `postgres`. Do not share the URI or password.

Install PostgreSQL client tools if `psql` is not available. Confirm with `psql --version`. Paste the test project's connection URI without a password, then enforce the expected project identity before running any restore command:

```powershell
$testDbUrl = Read-Host "Study Space Restore Test Session pooler URI (no password)"
$testDbUri = [Uri]$testDbUrl
if ($testDbUri.Scheme -ne "postgresql" -or
    $testDbUri.Port -ne 5432 -or
    $testDbUri.Host -notlike "*.pooler.supabase.com" -or
    $testDbUri.UserInfo -ne "postgres.ndzdyjlufxlnkdktgntr") {
  throw "Refusing database restore: this is not the isolated Study Space Restore Test connection."
}
```

If the check fails, stop. Do not weaken the check or substitute the production connection string. The database password is not included in the URI, so `psql` prompts for it.

Before restoring application objects, revoke the target project's default grants to client roles. Supabase's CLI restore guidance warns that the target project's defaults can otherwise grant broader access than the source project's intended privileges. Apply this before the schema dump is restored:

```powershell
psql --dbname $testDbUrl --variable ON_ERROR_STOP=1 --command "ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated; ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated; ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;"
```

Then run the main restore:

```powershell
psql --single-transaction --variable ON_ERROR_STOP=1 --file .\db-restore\roles.sql --command "ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated; ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated; ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;" --file .\db-restore\schema.sql --command "SET session_replication_role = replica" --file .\db-restore\auth_and_vault.sql --file .\db-restore\data.sql --dbname $testDbUrl
```

When prompted, enter the **test project's** database password. The command restores Auth users and identities before application data, then recreates Vault secrets using the test project's own encryption key. If it fails, stop and preserve the complete error output; do not repeatedly rerun a partially completed restore.

Restore migration history separately after the main restore succeeds:

```powershell
psql --single-transaction --variable ON_ERROR_STOP=1 --file .\db-restore\history_schema.sql --file .\db-restore\history_data.sql --dbname $testDbUrl
```

### 6. Restore Storage objects

Extract the Storage archive:

```powershell
New-Item -ItemType Directory -Force .\storage-restore | Out-Null
tar -xzf .\studyspace-storage.tar.gz -C .\storage-restore
```

The manifest will be at `.\storage-restore\storage\storage-manifest.json`.

Download `scripts/restore-storage.mjs` from the merged Study Space Monitor repository. This script is deliberately hard-locked to the isolated project reference `ndzdyjlufxlnkdktgntr` and refuses other project URLs.

Set the target URL and enter the **test project's** server-side key through a masked PowerShell prompt:

```powershell
$env:SUPABASE_URL = "https://ndzdyjlufxlnkdktgntr.supabase.co"
$secureKey = Read-Host "Test project's service_role key" -AsSecureString
$keyPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureKey)
try {
  $env:SUPABASE_SERVICE_ROLE_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($keyPointer)
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($keyPointer)
}
$env:STORAGE_RESTORE_DIR = (Resolve-Path .\storage-restore\storage).Path
try {
  node .\restore-storage.mjs
} finally {
  Remove-Item Env:SUPABASE_SERVICE_ROLE_KEY -ErrorAction SilentlyContinue
  Remove-Item Env:SUPABASE_URL -ErrorAction SilentlyContinue
  Remove-Item Env:STORAGE_RESTORE_DIR -ErrorAction SilentlyContinue
}
```

Run this from a folder containing the downloaded `restore-storage.mjs` file. It creates missing buckets, uploads the backed-up objects, and verifies object counts against the manifest. It does not accept the production project URL. The current restore script reapplies bucket settings, object bytes, content type, and cache-control; it does not yet restore arbitrary custom per-object user metadata. Treat that metadata as captured evidence in the manifest, not as restored state, and record this limitation in the recovery drill.

### 7. Verify the restored project

Verify, at minimum:

- Application tables, columns, indexes, and foreign keys exist.
- Key Study Space table row counts match the source snapshot.
- Auth user and identity counts match the manifest. Live sessions, refresh tokens, pending login tokens, and MFA factors are intentionally not restored; users must sign in again and any MFA-enrolled user must re-enroll MFA.
- Vault secret count matches the manifest and the secrets can be read through the target project's `vault.decrypted_secrets` view without displaying their values.
- Migration history is present.
- Storage bucket names, settings, object counts, and representative object downloads match the Storage manifest.
- Required extensions are present. The database schema export includes extension declarations; if an extension is unavailable or fails to install, stop and document it rather than skipping it.
- Edge Functions and project-level Auth/OAuth settings are documented as separate recovery items; this workflow does not deploy or configure them.

Do not connect the Student or Monitor production apps to the test project. Do not copy test-project settings back into production.

## Recovery limitations

The automated workflow backs up application database schema/data, Auth user records and identities, Vault secrets, and Supabase Storage objects. It does not automatically deploy Edge Functions or reproduce project-level Auth provider settings, API keys, custom domains, Edge Function secrets, live sessions, refresh tokens, pending authentication tokens, MFA factors, or every dashboard setting. These require separate recovery procedures.

A successful backup job proves that export and encryption completed; it does not prove restoration. Mark disaster recovery as verified only after the isolated database, Auth/Vault, and Storage restore have all completed and the checks above pass.

## Recovery readiness acceptance criteria

Do not describe disaster recovery as ready until all of the following are recorded:

1. A scheduled or manually dispatched backup completes and publishes database, Storage, metadata, and checksum assets.
2. Every downloaded encrypted part passes its SHA-256 comparison; both archives decrypt with the offline identity; the database archive extracts and contains all six expected SQL files.
3. The Storage archive extracts safely and its manifest matches the expected buckets and object counts.
4. The isolated database restore completes without errors; representative application, Auth, Vault, and migration-history checks pass.
5. The isolated Storage restore completes and verifies bucket settings, object counts, and representative downloads.
6. RLS, private answer-key access, Edge Function availability, cron jobs, and critical Student/Monitor workflows are checked separately.
7. Project configuration not included in the archive is re-established from a protected inventory.
8. The observed recovery time and data-loss window are documented as RTO and RPO.

Repeat the rehearsal after material changes to the export, restore, Auth, Vault, or Storage procedures.

## Supabase references

- [Backup and restore using the Supabase CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
- [Supabase Vault](https://supabase.com/docs/guides/database/vault)
- [Database connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres)
