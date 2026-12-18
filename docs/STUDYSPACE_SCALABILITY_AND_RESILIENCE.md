# Study Space scalability, resilience and systems architecture

**Audit date:** 18 December 2026  
**Scope:** Student, Monitor, public website, Supabase services and the Reading Library generation workflow.

This is an implementation-status audit, not a claim that the platform is certified for a particular concurrency level. The Instagram reference is a useful vocabulary for design discussions; its “10,000,000 users” statement is a promotional target, not evidence of tested capacity. Study Space must not advertise a ten-million-user capacity until representative load tests, provider limits and recovery objectives have been measured.

## Current architecture

- **Student:** React/Vite web app, GitHub Pages deployment, PWA asset caching, IndexedDB/Dexie local records and synchronisation to Supabase. Offline study is a deliberate feature, not a network-failure fallback.
- **Monitor:** React/Vite PWA with role-based access, Founder MFA, operational tooling, content governance, audit records and an offline workspace.
- **Backend:** Supabase Auth, PostgreSQL, Row Level Security, RPCs and Edge Functions. Private assessment answer keys are stored behind server-side access paths.
- **Content generation:** MIΛ uses Gemini as its primary provider and Cloudflare Workers AI for the general assistant's configured backup path. The Reading Library chapter-generation action is intentionally Gemini Free Tier only; it must not silently incur paid fallback costs. Generated chapters and question drafts are persisted one chapter at a time and remain unpublished pending educator review.
- **Static delivery:** GitHub Pages hosts the web applications and public site. PWA caches improve repeat visits and offline access. The apps do not control a bespoke global traffic-routing layer.

## Ten system-design concepts: verified status

| Concept | Current position | Engineering interpretation |
|---|---|---|
| Scaling | **Partly provided by managed hosting.** Static frontend delivery and Supabase services are managed, but the application has not been load-tested for a stated user count. | Measure concurrent sign-ins, database connections, Edge Function concurrency, storage throughput and provider quotas before selecting a scale target. |
| Load balancing | **Managed-platform routing only.** There is no custom Study Space load balancer. | Use the provider's routing while the workload is small. Add explicit routing only when geographic latency or service saturation is measured. |
| Caching | **Implemented in specific layers.** Student IndexedDB and PWA caches preserve local work and static assets; Monitor also has PWA/offline support. | Keep authenticated data and answer keys out of public/shared caches. Introduce a shared cache only for measured, safe, frequently-read data with clear invalidation rules. |
| Replication | **Provider-managed details not verified in this audit.** App code does not configure its own read replicas. | Confirm the Supabase plan's backup, point-in-time recovery and replica guarantees. Do not call backups “replication” or assume a replica is available. |
| Failover | **Partial provider failover.** General MIΛ can use its configured secondary provider. The Reading Library chapter workflow deliberately stops rather than paying for fallback. | Database-region failover and full application disaster recovery are not yet evidenced. Define RPO/RTO and rehearse restore before claiming full failover. |
| Sharding | **Not implemented.** Production uses one Supabase PostgreSQL project. | Do not shard prematurely. First optimise indexes, queries, pooling and read patterns; revisit partitioning or tenant sharding only when measurements justify operational complexity. |
| CDN | **Managed static delivery and PWA cache.** Frontends are deployed through GitHub Pages; app-specific CDN rules are not configured here. | Keep static files versioned and immutable, optimise images and split bundles. Use a controlled object-storage/CDN path for large media when required. |
| Message queue | **Partly implemented in the client.** Offline Student changes are queued for later sync; the Reading Library batch processes one chapter at a time in the authenticated Founder session and saves each chapter. It is not a durable server-side worker queue. | A persistent job queue with idempotency, leases, retries, dead-letter handling and observable job status is a future upgrade if unattended processing becomes necessary. |
| Circuit breaker | **Limited workflow-level stopping.** The batch pauses after an invocation failure; Gemini now gets one bounded retry for transient 502/503/504 or network interruption. This is not a distributed circuit breaker. | Add shared provider health state and a timed open/half-open/closed circuit if concurrent workloads make repeated provider failure costly. |
| Rate limiter | **Client-side pacing only** for the Reading Library batch (one request at a time with a cooldown). This is not a server-wide per-user quota. | Add authenticated server-side limits with per-user/feature budgets, abuse protection and transparent quota feedback before opening generation to more operators. |

## Additional controls already present

- Supabase authentication, Founder/staff role checks, MFA assurance checks and permission checks on administrative AI actions.
- Database Row Level Security and private answer-key RPCs.
- Audit events and provider success/failure telemetry.
- Student local-first storage, offline work retention and PWA installation.
- Versioned manuscript/chapter revisions and review-before-publication controls.
- Automated build, type-check, regression, PWA and browser acceptance workflows.

These controls improve security and recoverability; they are not substitutes for measured capacity, backups or a tested disaster-recovery plan.

## Staged engineering roadmap

### Stage 1 — low-cost reliability (current priority)

1. Preserve local-first Student workflows and durable per-chapter saves.
2. Keep request volume serial and bounded for Gemini Free Tier; surface the provider's real error body to the operator.
3. Record provider latency, status class, failure rate and feature-level usage without logging prompts, credentials or learner identifiers.
4. Add database indexes and query plans based on observed slow queries. Keep RLS policies and private answer keys intact.
5. Test at increasing, realistic concurrency levels and record p50/p95 latency, error rate, connection pressure and recovery behaviour.
6. Document backup ownership, restore procedure and recovery objectives; run a restore exercise.

### Stage 2 — measured growth

1. Introduce a durable server-side job queue for long-running work where operators need to close the browser safely.
2. Add server-enforced per-user and per-feature rate limits, idempotency keys, retry ceilings and dead-letter review.
3. Use connection pooling and read replicas only when database telemetry demonstrates a read/concurrency bottleneck and the plan supports them.
4. Add a managed cache for non-sensitive, read-heavy data only when cache-hit and invalidation economics are demonstrated.
5. Move large approved media to cost-appropriate object storage with CDN delivery and explicit lifecycle rules.

### Stage 3 — large-scale and multi-region readiness

1. Define supported concurrency and service-level objectives from load-test evidence; do not choose a user-count slogan as a capacity metric.
2. Add region-aware routing and tested application/database failover where latency and availability targets require it.
3. Consider table partitioning or tenant/data sharding only after a measured single-database bottleneck and a migration/restore strategy.
4. Run regular load, failover, backup-restore and security exercises; publish only the capacity and recovery targets those tests support.

## Production verification — 18 December 2026

The Supabase project status is `ACTIVE_HEALTHY`, and the platform health checks returned no active health incidents.

A targeted production performance pass added 15 foreign-key supporting indexes across private answer-key tables, book question/review/audit records, Reading Library ownership/progress and Monitor audit records. The Supabase unindexed-foreign-key advisory count dropped from 42 to 27. The Reading Library-related FK warnings from this pass are cleared. The remaining 27 warnings are outside this targeted change and should be prioritised by table size and query evidence rather than indexed indiscriminately.

Three recently-created policies were checked for request-scoped Auth evaluation:
- Reading Library editorial-review reads retain active admin + AAL2 requirements.
- Founder-attestation reads retain active admin + AAL2 requirements.
- Private Monitor documents retain Founder + AAL2 requirements.

The Supabase `auth_rls_initplan` performance warning count is now zero after rewriting the final Monitor documents policy using a statement-scoped `(select auth.jwt())` expression.

The current advisor still reports:
- 35 tables with multiple permissive policies for the same authenticated action. These require policy-by-policy intent and regression analysis before consolidation.
- 78 authenticated-callable `SECURITY DEFINER` functions. Review found MFA/admin checks in the inspected private book-answer-key retrieval, admin book-question, game-question approval and XP-adjustment RPCs; the learner nudge and progress RPCs are scoped to the calling learner. This spot-check is not a complete review of all 78 functions, and no blanket grants were changed.
- Leaked-password protection is disabled and the project has too few enabled MFA factor options. These are Auth dashboard configuration advisories; enabling another factor or changing sign-in policy requires an operational decision and verification of the selected provider/settings.
- `pg_net` is installed in the `public` schema. Its relocation is deferred until extension dependency and scheduled-job impact are assessed.

The current performance findings were reviewed against the live database rather than treated as proof of user-visible latency. Unused-index notices are not a reason to remove newly-added FK indexes: the FK indexes support referential maintenance and may not yet be exercised by current workload statistics.

## Release gates

Every reliability or design change must preserve privacy, offline work, answer-key confidentiality and the existing subscription rules. Run automated tests and production builds; inspect desktop, tablet and mobile layouts in both themes; keep keyboard access, readable contrast and reduced-motion support. Do not claim an infrastructure capability is active until its configuration and production behaviour have been verified.
