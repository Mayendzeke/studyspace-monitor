# Study Space Monitor access-control architecture

## Purpose

Study Space Monitor is moving from a single-administrator workspace to a department-aware operations platform. Authorization is permission-based: roles are collections of named permissions, and the UI is not the security boundary.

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

## Database model

The RBAC migration introduces four shared PostgreSQL tables:

- `main_roles`: stable role keys and department metadata.
- `main_permissions`: stable `module.action` permission keys.
- `main_role_permissions`: permission sets assigned to each role.
- `main_user_roles`: user-to-role assignments with optional expiry and assignment provenance.

The `main_has_permission(permission_key)` and `main_is_founder()` functions require an authenticated AAL2 session. Role assignment and revocation are performed through security-definer RPCs that check the caller's permission in the database.

## Founder bootstrap

The migration promotes the existing active administrator to `founder_ceo` only when exactly one active administrator exists at migration time. If the database has zero or multiple active administrators, the migration does not guess which person is the Founder. Manual, trusted provisioning is then required.

Founder access cannot be granted through the department role assignment form. The database blocks a user from assigning roles to themselves, revoking their own role through the workspace, or granting Founder access without already holding Founder authority.

## Current implementation boundary

The first Study Space Monitor build includes:

- The existing Monitor shell rebranded as Study Space Monitor.
- The established enhanced neumorphic design language, light/dark themes and responsive navigation.
- A command-center overview linking to existing working academic and learner workspaces.
- A Founder-only Access Control screen for staff-role assignments, revocation and permission catalogue review.
- The database role and permission registry.

This is the RBAC foundation, not the completed enterprise Operations Center. Department-specific dashboards, permission checks on every existing data operation, and full SOC, infrastructure, telemetry, deployment, finance, HR, threat-centre, backup and disaster-recovery workspaces remain separate implementation phases. Until each data surface has its corresponding database policies and server-side checks, new department accounts must not be treated as fully isolated production operators.

## Deployment safety

- Keep the migration in the reviewed pending ledger until it is merged and applied to the shared Supabase project.
- Confirm the migration is present in Supabase migration history before relying on Access Control.
- Test Founder login with AAL2, role assignment, role revocation, expired assignments and direct unauthorized RPC calls.
- Test each department against its own RLS and Edge Function boundaries before enabling that department for production.
- Do not change learner authentication, profiles, subscriptions, academic records or the shared backend identity during the Monitor rebrand.
