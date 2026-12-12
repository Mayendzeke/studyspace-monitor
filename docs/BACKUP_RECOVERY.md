# Study Space encrypted backup and recovery runbook

This runbook covers the scheduled encrypted PostgreSQL and Supabase Storage backups in **Study Space Monitor**, including recovery into a separate Supabase project.

## Current operating model

- The workflow runs daily at 02:30 UTC and can also be started manually from GitHub Actions.
- The database is exported with the Supabase CLI into separate roles, schema, data, and migration-history SQL files. This is the supported Supabase-to-Supabase logical restore format.
- Every Supabase Storage bucket and object is exported separately.
- Database and Storage archives are encrypted with **age** before publication.
- Encrypted backup parts, a metadata manifest, and a separate `SHA256SUMS` file are published as a GitHub Release. The workflow retains the latest seven backup releases.
- Supabase CLI is pinned to **2.122.1** and age to **1.4.0**.
- The age **private identity must remain offline**. Only the matching public recipient is stored in GitHub.

**Important format distinction:** releases created by the earlier workflow (before the Supabase-compatible dump update) contain a raw PostgreSQL custom-format dump. The revised recovery procedure in this document applies to releases whose manifest says `database_format=supabase_cli_sql_archive_encrypted_age`. Do not treat an older release as a verified managed-Supabase restore point.

## Required GitHub Actions configuration

Open **Settings → Secrets and variables → Actions** in the Study Space Monitor repository:

https://github.com/Mayendzeke/studyspace-monitor/settings/secrets/actions

The repository variable and secrets are:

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

The workflow pins **age v1.4.0**. The private identity is already stored locally by the operator at:

`%USERPROFILE%\StudySpaceBackup\studyspace-backup-identity.txt`

Keep it offline in a secure location, with a second protected copy stored separately. Never upload, commit, or send it. Only the matching public recipient belongs in GitHub.

## Run and verify a backup

1. Open the repository's Actions tab and select **Study Space Database Backup**.
2. Select **Run workflow** on `main`.
3. Confirm the job passes credential validation, the five Supabase CLI database exports, Storage export, encryption, and release publication.
4. Open the generated `studyspace-backup-YYYYMMDDTHHMMSSZ` release.
5. Confirm it contains database `.age` parts, Storage `.age` parts, a `.manifest.txt`, and a `.SHA256SUMS` file.
6. Download all encrypted assets and both verification files to a trusted local folder. Keep a separate off-site copy.

## Isolated database restore (Windows PowerShell)

**Never point these restore commands at production.** The current restore drill target is the separate project `ndzdyjlufxlnkdktgntr` named **Study Space Restore Test**. Before connecting, verify the project reference in the URL and confirm you are on that test project's **Connect** panel.

### 1. Verify the downloaded encrypted parts

Open PowerShell in the folder containing the downloaded release assets. Run:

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

For a single `part-00.age` file, copy it to a simpler name:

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

The archive must contain `roles.sql`, `schema.sql`, `data.sql`, `history_schema.sql`, and `history_data.sql`. If any file is missing or empty, stop.

### 5. Connect only to the isolated test database

In the **Study Space Restore Test** dashboard, open **Connect → Session pooler**. Copy its connection URI locally. It must contain project reference `ndzdyjlufxlnkdktgntr`, use port 5432, and target database `postgres`. Do not share the URI or password.

For safety, enter the test project's password when prompted by `psql`; do not put it in a command saved in shell history. Use the exact pooler host and username supplied by that project's dashboard.

Run the database restore from PowerShell, replacing only the pooler hostname with the value copied from the test project's Connect panel:

```powershell
psql --single-transaction --variable ON_ERROR_STOP=1 --file .\db-restore\roles.sql --file .\db-restore\schema.sql --command "SET session_replication_role = replica" --file .\db-restore\data.sql --dbname "postgresql://postgres.ndzdyjlufxlnkdktgntr@YOUR-TEST-POOLER-HOST:5432/postgres"
```

When prompted, enter the **test project's** database password. Do not use the production URI. If the command fails, stop and preserve the complete error output; do not repeatedly rerun a partially completed restore.

Restore migration history separately after the main database restore succeeds:

```powershell
psql --single-transaction --variable ON_ERROR_STOP=1 --file .\db-restore\history_schema.sql --file .\db-restore\history_data.sql --dbname "postgresql://postgres.ndzdyjlufxlnkdktgntr@YOUR-TEST-POOLER-HOST:5432/postgres"
```

### 6. Restore Storage objects

Extract the Storage archive into its own folder:

```powershell
New-Item -ItemType Directory -Force .\storage-restore | Out-Null
tar -xzf .\studyspace-storage.tar.gz -C .\storage-restore
```

The extracted `storage\storage-manifest.json` records bucket settings and object paths. The database restore brings back Storage metadata; the actual binary objects must also be uploaded to the matching buckets in the test project. Use only the test project's URL and server-side key for that upload. Never use production credentials for this drill. Verify every bucket and object count against the manifest.

### 7. Verify the restored project

Verify, at minimum:

- Expected application tables, columns, indexes, and foreign keys exist.
- Row counts for key Study Space tables match the source snapshot.
- Auth user records and relevant policies are present (do not expose user records in reports).
- Migration history is present.
- Storage bucket names, object counts, and representative object downloads match the Storage manifest.
- Edge Functions and project-level Auth/OAuth settings are documented as separate recovery items; they are not deployed or configured by this database-and-Storage backup workflow.

Do not connect the Student or Monitor production apps to the test project. Do not copy test-project settings back into production.

## Recovery limitations

The automated workflow backs up PostgreSQL logical data and Supabase Storage objects. It does not automatically deploy Edge Functions or reproduce project-level Auth provider settings, API keys, custom domains, secrets, or every dashboard setting. These require separate recovery procedures.

A successful backup job proves that export and encryption completed; it does not prove restoration. Mark disaster recovery as verified only after the isolated database and Storage restore have both completed and the checks above pass.

## Supabase references

- [Backup and restore using the Supabase CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
- [Database connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres)
