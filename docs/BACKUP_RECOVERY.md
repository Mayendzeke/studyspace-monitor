# Study Space encrypted backup and recovery runbook

This document describes how to configure and operate the scheduled encrypted PostgreSQL and Supabase Storage backup in the **Study Space Monitor** repository.

## Recovery limitations — read before relying on this workflow

**This workflow is an unverified backup implementation, not a proven disaster-recovery system.** A successful workflow run would prove that the export and publication steps completed; it would not prove that the resulting files can be restored into a Supabase project.

### Database export compatibility

The current workflow uses `pg_dump --format=custom --no-owner --no-privileges` against the full PostgreSQL database. This is not the same as `supabase db dump`.

Supabase's CLI dump intentionally excludes platform-managed schemas such as `auth`, `storage`, and extension schemas. Its default schema dump also omits data and custom roles unless the relevant flags are requested. Therefore, replacing the current full `pg_dump` with a default CLI dump would silently change the recovery scope and would not preserve Auth user records or Storage metadata.

Conversely, the current full dump may include Supabase-managed objects that a new Supabase project manages itself. A plain `pg_restore` into another hosted Supabase database is **not approved or verified**: object ownership, managed schemas, extensions, roles, triggers, and platform-managed migrations can cause conflicts or unsafe overrides. Do not run the restore outline against production or a live project.

Before selecting a restore method, inspect the archive with `pg_restore --list` on a trusted machine and compare its contents with the target project's managed schemas. Use a documented Supabase platform restore/clone process where appropriate, or build and rehearse a compatible staged restore procedure. Treat the Supabase project-cloning feature as a separate option whose current availability and limitations must be checked before use.

### Backup consistency and omitted configuration

The database dump and Storage object export happen sequentially, not as one atomic snapshot. If learners or administrators change database records or upload/delete Storage objects while the job is running, the database metadata and object archive may represent slightly different points in time. A restore rehearsal must check for missing objects and orphaned metadata.

The workflow does not by itself reproduce a complete Supabase project. Separately inventory and securely preserve the configuration needed to rebuild:
- Edge Function source and deployment configuration (source is in GitHub; deployed secrets are not).
- Auth providers, redirect URLs, email settings, and other Auth configuration.
- Storage bucket policies/settings and any project-level Storage configuration not captured by the object export.
- Extensions and their versions, project settings, network restrictions, and relevant integrations.
- Scheduled jobs and external schedules, including their commands and required secrets.
- Vault secrets and encryption dependencies. Never assume encrypted values remain readable in another project unless the required encryption root key and supported migration procedure are confirmed.

Do not put secrets, database connection strings, private age identities, or service-role keys in this repository or in a backup manifest. Keep the age private identity offline with a separately protected second copy.

### Minimum acceptance criteria before declaring recovery ready

1. A scheduled or manually dispatched run completes successfully and publishes database, Storage, and checksum assets.
2. The encrypted database archive decrypts with the offline identity; the checksum manifest verifies; `pg_restore --list` can read the dump.
3. The Storage archive decrypts, extracts safely, and its manifest matches the exported object count and expected buckets.
4. A separate, non-production Supabase project is restored using an approved procedure. No production project is used as a test target.
5. The rehearsal verifies representative learner accounts/Auth records, subscriptions, progress, private answer keys, Storage objects, RLS, functions, cron jobs, and critical Student/Monitor workflows.
6. Edge Functions, Auth settings, secrets, integrations, and other project configuration are re-established without exposing credentials.
7. Recovery time and data-loss window are recorded. The rehearsal is repeated after material changes to the backup/restore process.

Until all criteria pass, describe the workflow as **configured in source but unverified**, not as an operational or tested backup.

## Current operating model

- The workflow runs daily at 02:30 UTC and can also be started manually from GitHub Actions.
- It creates a PostgreSQL custom-format dump and exports every Supabase Storage bucket and object.
- The database dump and Storage archive are encrypted with **age** before publication.
- Encrypted backup parts and a manifest are published as a GitHub Release. The workflow retains the latest seven backup releases.
- The age **private identity must remain offline**. Only the matching public recipient is stored in GitHub.
- Supabase Free projects do not include automatic daily platform backups. This repository workflow is the intended off-site backup path; it is not operational until all credentials below are present, and it remains unverified until the restore acceptance criteria in this document pass.

## Required GitHub Actions configuration

Open **Settings → Secrets and variables → Actions** in the Study Space Monitor repository:

https://github.com/Mayendzeke/studyspace-monitor/settings/secrets/actions

Confirm the repository variable and create the following repository secrets. Do not put any secret value in source code, issues, pull requests, logs, or chat.

| Name | Type | Value |
|---|---|---|
| `VITE_SUPABASE_URL` | Repository variable | `https://tibcoottzstnqkfpwabk.supabase.co` |
| `SUPABASE_DB_URL` | Repository secret | PostgreSQL connection URI for the Study Space project |
| `SUPABASE_SERVICE_ROLE_KEY` | Repository secret | The project's server-side legacy `service_role` key; never use the public `anon` or publishable key |
| `BACKUP_AGE_RECIPIENT` | Repository secret | The public age recipient beginning with `age1` that matches your offline private identity |

### 1. PostgreSQL connection URI

In the Supabase dashboard, open the Study Space project → **Connect** → **Session pooler**. Copy the connection string exactly as shown, replace its password placeholder with the database password, and keep the session-pooler port **5432**. The username should be `postgres.tibcoottzstnqkfpwabk`; the pooler hostname must be copied from the dashboard (do not try to construct it yourself). Use database `postgres`. GitHub-hosted runners use IPv4, so the shared Session pooler is the reliable choice on the Free plan. Do not use the Transaction pooler string on port 6543 for this backup job. Supabase documents the Session pooler connection format and IPv4 availability in its [database connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres).

Only use an existing database password if you know it. If it has been forgotten, reset it under **Project Settings → Database** and update any other external database clients that use the old password. Do not post the URI or password anywhere public.

### 2. Server-side Storage key

In the Supabase project, open **Project Settings → API Keys** and copy the server-side `service_role` key required by the current backup script. It bypasses Row Level Security and grants elevated access. Store it only as the GitHub Actions secret `SUPABASE_SERVICE_ROLE_KEY`. Never use an `anon` or publishable key for this job, and never place the value in the browser, repository, or a committed `.env` file.

### 3. Generate the age encryption identity

The backup workflow pins **age v1.4.0** so it can encrypt to the current post-quantum recipient format. On Windows, download the official [age v1.4.0 Windows x64 archive](https://github.com/FiloSottile/age/releases/download/v1.4.0/age-v1.4.0-windows-amd64.zip) and extract it to a trusted local folder. Open PowerShell in that extracted folder and run:

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\StudySpaceBackup" | Out-Null
.\age-keygen.exe -o "$env:USERPROFILE\StudySpaceBackup\studyspace-backup-identity.txt"
```

The tool prints a public recipient beginning with `age1pq1`. Copy **only that full public recipient** into the GitHub secret `BACKUP_AGE_RECIPIENT`. The value is long; make sure you copy the entire line. The workflow checks the recipient and uses the matching age v1.4.0 release.

Keep `studyspace-backup-identity.txt` offline in a secure location, with a second protected copy stored separately. Do not upload it to GitHub, commit it, send it in chat, or put it in the same backup release. Without this private identity, encrypted backups cannot be decrypted. The private identity begins with `AGE-SECRET-KEY-PQ-1`; never enter that value into GitHub. Only the public recipient belongs in the repository secret.

## Run and verify a backup

1. Open the repository's Actions tab and select **Study Space Database Backup**.
2. Select **Run workflow** on the `main` branch.
3. Wait for a successful run. The credential preflight must pass, followed by the encrypted database backup and Storage export, then the recovery release publication.
4. Open the generated `studyspace-backup-YYYYMMDDTHHMMSSZ` release.
5. Confirm it contains one or more encrypted `.age` database parts, encrypted Storage parts, and a manifest with SHA-256 checksums.
6. Download the encrypted release assets and keep a separate off-site copy. A successful job is not a substitute for periodically testing a restore.

## Recovery outline

Use a trusted machine with PostgreSQL client tools and age installed.

1. Download all parts for one backup release and its manifest.
2. Verify file hashes against the manifest before decrypting.
3. Reassemble split parts in numeric order if the backup was larger than 1.8 GB.
4. Decrypt the database and Storage files using the offline identity. Example:

```sh
age --decrypt --identity studyspace-backup-identity.txt --output studyspace.dump studyspace.dump.age
age --decrypt --identity studyspace-backup-identity.txt --output studyspace-storage.tar.gz studyspace-storage.tar.gz.age
```

5. Restore the PostgreSQL custom-format dump to the intended Supabase database with `pg_restore`, after reviewing the destination and the restore options. Do not restore over production without a verified recovery plan.
6. Extract the Storage archive and restore the objects to their matching buckets. The archive includes a Storage manifest describing bucket settings and object metadata.
7. Verify table counts, Auth-related records, bucket contents, Edge Function availability, and critical Student/Monitor flows before allowing normal use.

The repository currently automates backup creation and encrypted release publication; restoration remains a deliberate, operator-controlled procedure. Test the restore procedure in a separate project before relying on it for a production recovery.

## What the latest preflight reported

The latest failed backup run showed empty values for `SUPABASE_DB_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `BACKUP_AGE_RECIPIENT`. The `VITE_SUPABASE_URL` variable was present and matched the production project URL.

The workflow has been updated to report **all** missing settings in one preflight failure instead of stopping at the first missing value. Once the real values above are entered in GitHub Settings, run the workflow manually and verify the resulting encrypted release.
