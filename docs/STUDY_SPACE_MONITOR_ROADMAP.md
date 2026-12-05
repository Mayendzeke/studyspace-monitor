# Study Space Monitor — platform build roadmap

## Product and company identity
- Product suite: Study Space Student, Study Space Tutor, Study Space Monitor.
- Parent company: Λ Consortium.
- Legal footer: Study Space, a Λ Consortium company.
- Product credit: Powered by Λ Consortium beneath Study Space and MIΛ.
- Monitor PWA title: Study Space Monitor. Monitor splash label: Hub.
- Splash order: official graduation-cap mark drawn by the invisible-pencil stroke animation; colour reveal; app label; then authentication. Λ Consortium remains small at the bottom.
- Preserve the established Monitor neumorphic/3D visual system, responsive layouts, light/dark themes and official graduation-cap mark.

## Product architecture
Study Space Student, Tutor and Monitor are connected interfaces to the existing Study Space platform. They must continue using the same Supabase project, learner identities, profiles, subscriptions, academic records, curriculum data, storage and notification infrastructure. Do not create a parallel learner database or migrate existing users merely to support Monitor departments.

## Monitor workspace map

### Executive command and operations
- Founder / CEO command centre with consolidated operational view.
- Operations Center: learner and school operations, onboarding queues, service availability, operational incidents and task ownership.
- School Management: institutions, school onboarding, tutors, cohorts and school success.
- User Management: staff and user directory, account lifecycle, role assignment and access review.
- Feature Flags and Settings: controlled rollout, environment configuration and operational preferences.

### Security Operations Center (SOC)
- Security overview, alerts, incident queue and response status.
- Audit Logs: privileged actions, role changes, account changes, access decisions and exports.
- Threat Center: suspicious sign-ins, failed login patterns, abuse indicators, rate-limit events and incident investigation.
- Device Trust and session review, MFA posture and access-policy review.
- SOC views must be backed by actual auth/security events. Never display simulated alerts as live threats.

### Infrastructure and engineering
- Application, server and infrastructure telemetry.
- System Health: service probes, latency, error rates, resource saturation and availability.
- Deployments: release history, workflow status, approvals and rollback references.
- Live Logs: scoped application and Edge Function logs.
- Infrastructure inventory and health for hosting, storage and network dependencies.
- API Explorer and Database Explorer: safe, read-only by default, with explicit permission gates for any mutation.
- PostgreSQL, Redis, Docker, ChromaDB and Ollama integrations only where those services actually exist and expose an authenticated interface. Do not invent connected services or display fake health values.
- Backups and Disaster Recovery: backup verification, retention, restore testing and recovery procedures.

### AI operations
- AI Health Center: provider/model availability, request success, latency, error rates and fallback status.
- Model lifecycle, prompts, embeddings, retrieval quality, token/usage and cost controls.
- Gemini free-tier policy and existing fallback behavior remain intact; no paid provider or paid API is introduced without explicit approval.
- Keep provider implementation details out of student-facing UI.

### Business intelligence and commercial operations
- BI Dashboard: verified KPIs, trends, cohort and school performance, operational reports and exports.
- Finance: revenue, payment verification, refunds policy, expenses and reconciliation.
- Billing: subscription plans, renewals, invoices and payment status.
- Sales and Marketing: acquisition, conversion, campaigns and customer pipeline.
- HR: staff directory, recruitment, workforce records and role lifecycle.
- Compliance: policies, retention, data-subject requests and compliance evidence.

### Existing academic and learner workspaces to retain and integrate
- Learners and guardian verification.
- Today's Session, classroom/live-class operations and timetables.
- Learning-material review and approval queues.
- Content Studio, assessment review, homework and learner support.
- Labs and subject-specific learning tools.
- Academic progress, learner engagement and student activity.
- MIΛ teaching assistant workspace.
- Messages, notifications, testimonials, subscriptions and access PIN workflows.
- Education directory and school/tutor information.

## Enterprise authorization requirements
The existing RBAC registry is the foundation, not the finished security model. The 15 seeded role families and permission catalogue must be applied consistently to:
1. Navigation visibility and page entry.
2. Action-level controls (view, create, edit, approve, publish, export, revoke, deploy, restore, delete).
3. Supabase Row Level Security for every protected table and storage bucket.
4. Edge Function authorization for every privileged operation.
5. Audit records for grants, revocations, privileged reads/exports and mutations.
6. Session, MFA and device-trust requirements.
7. Negative tests proving a role cannot call a hidden action directly or access another department's data.

Founder / CEO retains full platform authority. Other roles receive only their assigned department permissions. Do not enable department sign-in until the profile/authentication model, RLS and Edge Function boundaries are complete and independently tested for that role.

## Delivery gates
- Gate 1 — Identity and brand: restore Study Space naming and Λ Consortium attribution without changing learner data or authentication.
- Gate 2 — Founder command centre: build real, source-backed operational summaries and a clear module launcher.
- Gate 3 — Permission-aware workspace shell: load effective permissions, gate routes and actions, and preserve the Founder experience.
- Gate 4 — Backend authorization: secure each data surface and Edge Function; add audit events and negative tests.
- Gate 5 — Department workspaces: implement SOC, infrastructure, AI, BI, finance, HR, support, school success, content, sales, marketing and compliance with verified data sources.
- Gate 6 — Operational integrations: connect only existing, configured services; add backup/restore drills, logs, telemetry and deployment controls.
- Gate 7 — Production validation: regression, accessibility, mobile, security, role-isolation and deployment checks before enabling each department.

## Current verified state
- The Monitor command-centre shell and existing academic workspaces are present.
- The RBAC schema, 15 role families, permission catalogue, Founder bootstrap and protected role assignment/revocation RPCs are present in the shared database.
- The latest main deployment was verified successful before this branding branch.
- Department-specific login and complete action-level authorization are not yet enabled. The current access-control page warns against activating staff for live department work.
- SOC, infrastructure telemetry, AI health, BI, finance/HR and the other enterprise modules above are planned workspaces, not completed live integrations.

## Non-negotiable safeguards
- Preserve all existing Study Space learner accounts and records.
- Keep the current shared Supabase project and current sign-in path stable until a tested staff identity design is ready.
- Do not expose service-role keys, database credentials or provider secrets in browser code.
- Do not claim a service is healthy unless a real check succeeded.
- Do not fabricate logs, alerts, KPIs, provider health, infrastructure or deployment state.
- Prefer free/current infrastructure and existing services. No paid upgrades or APIs without explicit approval.

## Current implementation and release update — 5 December 2026

This update supersedes the older status below where it describes SOC, telemetry, AI Health, BI, Finance/HR and other enterprise modules as merely planned. Their application workspaces, database foundations and permission-aware data paths now exist in the main branch. The exact integration and acceptance gaps are tracked in [MONITOR_PRODUCTION_READINESS.md](MONITOR_PRODUCTION_READINESS.md).

- Main commit `2b409107e9342debae82ac6ab37f61fa9a1628d5` passed the full GitHub Actions build and Pages deployment.
- The deployed workflow passed the complete regression suite, production Edge Function type-checks, dependency audit, authentication probes and PWA/MIΛ handoff verification.
- The current 7-day/168-hour trial policy supersedes the historical 48-hour trial implementation described in older updates.
- External telemetry, authenticated deployment controls and encrypted backup setup require Founder-configured credentials; no provider health or backup success is assumed.
- Department accounts remain subject to role-by-role negative authorization tests before broad activation.
- The Monitor design remains the established responsive neumorphic/3D interface with light/dark themes, official graduation-cap mark and shared Study Space identity.
