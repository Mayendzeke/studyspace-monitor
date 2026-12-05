# Study Space Monitor access-control and enterprise operations architecture

## Purpose

Study Space Monitor is the Founder-led control plane for Study Space. Founder retains full platform visibility and authority. Department users enter only their assigned workspace. The application UI is not the security boundary: PostgreSQL permission checks and Row Level Security enforce access.

## Identity and authentication

- Founder uses the existing active `admin` profile and the `founder_ceo` role.
- Department users use a distinct `staff` profile identity. Staff are not assigned the legacy `admin` profile role, so they do not inherit the legacy administrator data policies.
- Learner identities remain `learner` and cannot receive department roles.
- Monitor sign-in first checks an active profile and active `monitor.access` role assignment through a boolean-only pre-MFA function. This allows valid users to reach the authenticator gate; all protected permissions and data still require AAL2.
- Founder identity is resolved from the active Founder role and active admin profile; it does not depend on the JWT AAL claim being refreshed. This identity check grants no protected access. All protected permissions, data and operations still require AAL2 through `main_has_permission` and RLS. The Founder display label is `Mr Zwane`.
- `main_has_permission` checks the profile's active state and the role-permission mapping on every protected database request. Deactivation therefore blocks subsequent RLS-authorized requests even if an older JWT has not expired.
- The Founder can invite, activate, deactivate, assign and revoke staff department roles in Access Control. Invitations are sent through Supabase Auth. The invited staff member must accept the invitation and set a password before signing in.
- Founder access cannot be created or revoked through the department access workflow. The existing trusted Founder bootstrap remains separate.

## Registered role families

- Founder / CEO
- COO
- CTO
- Security Officer
- DevOps
- Support
- Finance
- Human Resources
- Data Analytics
- AI Engineer
- School Success
- Content Team
- Marketing
- Sales
- Compliance

## Permission and data model

The RBAC registry uses:

- `main_roles`: stable role keys and department metadata.
- `main_permissions`: stable `module.action` permission keys.
- `main_role_permissions`: permission sets assigned to each role.
- `main_user_roles`: user-to-role assignments with expiry and assignment provenance.

Founder-only staff provisioning is implemented by the `manage-monitor-staff` Edge Function. It validates the signed-in caller, AAL2, Founder role and `roles.manage` before using the service role to invite a user and create a `staff` profile. Service credentials remain server-side.

The generic operational work queue is `monitor_operations_records`. Its RLS policies map each record's module to that module's view/manage permissions. Changes are written to a restricted audit table. Modules include:

- Security Operations Center
- Application telemetry
- Infrastructure operations
- AI Health
- Business intelligence
- Finance
- Human Resources
- Deployment management
- Backup and disaster recovery
- Integrations
- Enterprise operations
- Support
- School success
- Content operations
- Marketing and growth
- Sales and commercial

Department users only see modules for which their assigned role grants view permission. The Founder receives every registered permission.

## Integrated data sources currently implemented

- Existing Study Space `audit_events` are mirrored into the SOC record stream. The bridge intentionally omits learner identifiers and raw event details.
- Authenticated Monitor page navigation and client runtime errors are captured through a rate-limited telemetry RPC. Direct client inserts into the telemetry table are denied.
- AI health summaries aggregate the existing server-side `ai_generation_usage` ledger by provider and purpose. They do not expose actor identities or prompts.
- BI summaries are computed in a permission-checked database function and return aggregate learner, study-session, assessment, AI-usage and finance totals.
- Finance has a separate ledger, currency-aware totals and a finance-only audit trail.
- HR has a staff-only directory RPC, employment records and an HR-only audit trail.
- Deployment management reads the public Study Space Monitor GitHub Actions workflow status and supports operational release records.
- Infrastructure includes an authenticated database API reachability check and permission-checked PostgreSQL size, session, transaction, cache-hit and deadlock metrics.

## Live provider integration and telemetry

- Supabase Management API credentials are stored in Supabase Vault and never returned to the browser. The integration service reads actual project Prometheus metrics, unified service logs and backup inventory.
- GitHub Actions read status remains public/read-only until a fine-grained repository token is configured. Founder-only dispatch uses the GitHub workflow dispatch API and validates rollback targets against successful main-branch runs.
- AI request telemetry stores provider, model, purpose, duration, success, fallback and a bounded error category across learner MIΛ, administrator MIΛ, homework, lesson recap, Lab learning, uploaded study packs and scheduled homework fallback. It deliberately excludes learner IDs, prompts and response text.
- Integration check records are created only from real provider responses. No connected status is seeded or manually selectable. Telemetry and infrastructure roles can read only their own log/metrics check streams through RLS.
- The deployment workflow accepts an optional target commit SHA for Founder-controlled deployment/rollback. The workflow still runs the full regression, Edge Function type-check and production build gates before publishing.

## Integration boundaries

The platform does not claim a source is connected when it is not. The following require provider credentials, server-side collectors or operational procedures that are not available to the browser client:

- Supabase host CPU, memory, network, storage-capacity and regional service metrics.
- Full server/Edge Function tracing and provider-level AI latency, availability and fallback instrumentation.
- GitHub workflow dispatch, release approvals and rollback execution; the current repository integration is status-read only.
- Supabase backup inventory, restore execution and verified disaster-recovery drills.
- Bank, mobile-money and accounting-provider ingestion.
- External connector health checks and authenticated event ingestion.

These are shown as explicit integration boundaries, not fabricated healthy statuses. The Finance ledger and HR workflow are internal records, not substitutes for external accounting/payroll or document-management systems.

## Production safety

- Existing learner profiles, subscriptions, academic records and student authentication remain separate from department staff identities.
- Existing academic/learner workspaces remain Founder-only in Monitor. Department accounts are restricted to the Operations Center and module-specific RLS-protected data.
- Operational and HR/Finance tables have RLS enabled and module-scoped policies.
- Sensitive finance and HR audit snapshots are restricted to their respective departments.
- The public client contains no service-role key.
- Founder MFA is mandatory for Access Control and staff provisioning.

## Deployment and migration ledger

The enterprise operations migrations through `20261205002300` have been applied to the shared Study Space Supabase project and are recorded in `supabase/migrations/applied-versions.json`. The `manage-monitor-staff` Edge Function is deployed with JWT verification enabled.

The GitHub Actions workflow type-checks the new staff function and runs the Monitor regression suite before publishing the frontend.


## Current production readiness — 5 December 2026

The enterprise UI and data-plane foundations are implemented in the main branch. The latest production build/deploy and automated regression/security workflow passed on commit `2b409107e9342debae82ac6ab37f61fa9a1628d5`. This does not certify external providers or live restore readiness.

Founder-side setup still required:
- Supabase Management API credential for provider metrics, unified logs and backup inventory.
- Fine-grained GitHub Actions credential for workflow dispatch/rollback and secure backup-secret provisioning.
- Backup database URI, Storage service key and age public recipient, configured only through the secure Integrations screen; keep the age private identity offline.
- Successful backup run plus an isolated restore drill.
- Role-by-role positive and negative access tests before department activation.
- Real-account end-to-end acceptance for learner/guardian, subscription, content, assessment and classroom workflows.

The current trial policy is 7 consecutive days (168 hours), superseding the historical 48-hour implementation. Finance remains manual MTN MoMo verification; no automated mobile-money or bank feed is claimed.

See [MONITOR_PRODUCTION_READINESS.md](MONITOR_PRODUCTION_READINESS.md) for the release evidence and outstanding acceptance checklist.
