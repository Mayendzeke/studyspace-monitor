# Study Space encrypted backup and recovery runbook

This document describes how to configure and operate the scheduled encrypted PostgreSQL and Supabase Storage backup in the **Study Space Monitor** repository.

## Current operating model

- The workflow runs daily at 02:30 UTC and can also be started manually from GitHub Actions.
- It creates a PostgreSQL custom-format dump and exports every Supabase Storage bucket and object.
- The database dump and Storage archive are encrypted with **age** before publication.
- Encrypted backup parts and a manifest are published as a GitHub Release. The workflow retains the latest seven backup releases.
- The age **private identity must remain offline**. Only the matching public recipient is stored in GitHub.
- Supabase Free projects do not include automatic daily platform backups. This scheduled off-site workflow is therefore the configured backup path; the workflow is not operational until all credentials below are present.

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
5. Confirm it contains one or more encrypted `.age` database parts, encrypted Storage parts, a metadata manifest, an archive checksum file, and a split-part checksum file.
6. Download the encrypted release assets and keep a separate off-site copy. A successful job is not a substitute for periodically testing a restore.

## Recovery outline

Use a trusted machine with PostgreSQL client tools and age installed.

1. Download all parts for one backup release and its manifest.
2. Verify every downloaded split part with the published `*.parts.sha256` file from the release, from the directory containing the downloaded parts (for example, `sha256sum --check studyspace-YYYYMMDDTHHMMSSZ.parts.sha256`). Do not decrypt a part.
3. Reassemble the database and Storage archives separately, concatenating each archive's numbered parts in numeric order into the original encrypted archive filenames recorded in the metadata manifest.
4. Verify the reconstructed encrypted archives with the published `*.archives.sha256` file (for example, `sha256sum --check studyspace-YYYYMMDDTHHMMSSZ.archives.sha256`). Continue only if both checksum steps pass.
5. Decrypt the database and Storage files using the offline identity. Example:

```sh
age --decrypt --identity studyspace-backup-identity.txt --output studyspace.dump studyspace.dump.age
age --decrypt --identity studyspace-backup-identity.txt --output studyspace-storage.tar.gz studyspace-storage.tar.gz.age
```

6. Restore the PostgreSQL custom-format dump to the intended Supabase database with `pg_restore`, after reviewing the destination and the restore options. Do not restore over production without a verified recovery plan.
7. Extract the Storage archive and restore the objects to their matching buckets. The archive includes a Storage manifest describing bucket settings and object metadata.
8. Verify table counts, Auth-related records, bucket contents, Edge Function availability, and critical Student/Monitor flows before allowing normal use.

The repository currently automates backup creation and encrypted release publication; restoration remains a deliberate, operator-controlled procedure. Test the restore procedure in a separate project before relying on it for a production recovery.

## What the latest preflight reported

The latest failed backup run showed empty values for `SUPABASE_DB_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `BACKUP_AGE_RECIPIENT`. The `VITE_SUPABASE_URL` variable was present and matched the production project URL.

The workflow has been updated to report **all** missing settings in one preflight failure instead of stopping at the first missing value. Once the real values above are entered in GitHub Settings, run the workflow manually and verify the resulting encrypted release.
