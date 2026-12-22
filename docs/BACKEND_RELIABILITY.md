# Study Space backend reliability

## Homework fallback worker

The scheduled HTTP endpoint is a dispatcher, not a long-running request handler.

1. Supabase Cron invokes `process-homework-fallbacks` once per minute using the existing Vault-managed cron token.
2. The Edge Function verifies the token and asks the database to atomically claim one due request.
3. The claim RPC uses `FOR UPDATE SKIP LOCKED`, records a three-minute lease in `updated_at`, rechecks that the learner is active and aged 9+, and increments the attempt count.
4. The dispatcher persists a run record, starts one bounded task with `EdgeRuntime.waitUntil`, and returns HTTP 202 immediately.
5. The background task generates and persists the learner response. A successful compare-and-set changes only the claimed `mia_generating` row to `mia_replied`.
6. A transient error returns the request to `waiting_for_teacher` with exponential backoff (2, 4, 8, 16 minutes; maximum 30 minutes). The fifth failed attempt becomes `mia_failed`; teacher support remains available.

A worker that dies after claiming an item leaves a lease. After three minutes, another worker can reclaim it. A separate database job moves a stale item that has already used all five attempts to the terminal state. Provider generation is capped at 65 seconds, and the request/dispatcher itself remains short and protected by the existing eight-second pg_net timeout.

## Operational signals

- `monitor_platform_job_runs`: one record per claimed work item, including attempt number, status, duration and safe error category.
- `monitor_platform_reliability_events`: deduplicated terminal failures, stale recovery events and scheduled HTTP timeouts/5xx responses.
- `private.studyspace_reliability_http_requests`: records the exact pg_net request ID and job key as the scheduler dispatches. `private.capture_studyspace_http_failures()` joins responses to this private registry every five minutes, so it cannot mislabel an unrelated integration failure as a homework-worker incident. Missing responses are flagged after three minutes.
- `private.recover_expired_studyspace_chapter_sessions()`: marks expired in-progress chapter checkpoints as `abandoned`, without deleting saved private sections.
- Monitor → Operations Center → Reliability: permission-scoped, read-only view of job history and incidents.

All reliability tables have RLS. The Monitor UI reads them only for users with the existing `telemetry.view` permission. Edge Functions and database schedulers write through server-side privileges; browser clients cannot insert or mutate operational events.

## What success means

A cron tick is not counted as completed work. A run is successful only after the homework response is saved. A retry is visible as `retry_wait`; a terminal failure produces an incident. Scheduled HTTP failures are captured independently by the database sweep. Empty queues remain idle and do not inflate success counts.

## Recovery and support

- Inspect the Reliability module before manually retrying a failed task.
- A `retry_wait` item is automatically retried when `fallback_due_at` is reached.
- A `mia_failed` item remains available for teacher support and should not be silently reset.
- Expired chapter sessions retain their saved parts. Start a new checkpoint from the Reading Library batch to continue generation.
- Do not raise retry limits or remove learner-eligibility checks to hide errors.
- Provider-level CPU/memory/connection metrics remain unavailable until the scoped Supabase Management API credential is configured; do not substitute estimated values.
