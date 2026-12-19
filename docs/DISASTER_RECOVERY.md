# Study Space Monitor — Disaster Recovery

This file is a legacy entry point. The authoritative and current backup, encryption, verification and isolated-restore procedure is maintained in [BACKUP_RECOVERY.md](./BACKUP_RECOVERY.md).

The previous instructions in this file described an obsolete PostgreSQL custom-format backup and contained a stale Storage restore path. They must not be used for the current workflow. The current workflow publishes an age-encrypted archive containing Supabase CLI SQL exports, a separate Storage archive, a manifest and checksums.

Always follow BACKUP_RECOVERY.md for the current format and restore steps. The recovery script is deliberately restricted to the isolated Study Space Restore Test project. Do not run recovery commands against the production project.
