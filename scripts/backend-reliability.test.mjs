import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync("supabase/functions/process-homework-fallbacks/index.ts", "utf8");
const migration = readFileSync("supabase/migrations/20261222130000_studyspace_backend_reliability_and_homework_worker.sql", "utf8");
const page = readFileSync("src/components/OperationsCenterPage.tsx", "utf8");
const css = readFileSync("src/styles.css", "utf8");

test("homework fallback claims one durable work item and returns before provider generation completes", () => {
  assert.match(worker, /claim_next_studyspace_homework_fallback/);
  assert.match(worker, /EdgeRuntime\.waitUntil\(task\)/);
  assert.match(worker, /\{ success: true, accepted: true, claimed: 1, runId: run\.id \}/);
  assert.match(worker, /AbortSignal\.timeout\(65000\)/);
  assert.doesNotMatch(worker, /for\s*\(const candidate of pending/);
});

test("failed homework work is retryable with bounded attempts and exponential backoff", () => {
  assert.match(worker, /attempts >= 5/);
  assert.match(worker, /Math\.min\(30, 2 \*\* Math\.max\(0, attempts - 1\) \* 2\)/);
  assert.match(migration, /fallback_attempts < 5/);
  assert.match(migration, /updated_at <= now\(\) - interval '3 minutes'/);
  assert.match(migration, /for update of request skip locked/i);
  assert.match(migration, /recover_stale_studyspace_homework_requests/);
});

test("worker and HTTP failures are persisted for the Monitor reliability workspace", () => {
  assert.match(migration, /create table if not exists public\.monitor_platform_job_runs/);
  assert.match(migration, /create table if not exists public\.monitor_platform_reliability_events/);
  assert.match(migration, /capture_studyspace_http_failures/);
  assert.match(migration, /studyspace_reliability_http_requests/);
  assert.ok(migration.includes("left join net._http_response as response on response.id = request.request_id"));
  assert.match(migration, /response\.id is null[\s\S]*?interval '3 minutes'/i);
  assert.match(worker, /monitor_platform_job_runs/);
  assert.match(worker, /monitor_platform_reliability_events/);
  assert.match(worker, /run-ledger-persistence-failed/);
  assert.match(worker, /The retry limit has been reached; teacher support remains available/);
  assert.match(page, /<ReliabilityPanel \/>/);
  assert.match(page, /monitor_platform_job_runs/);
  assert.match(page, /monitor_platform_reliability_events/);
  assert.match(css, /operations-reliability-flow/);
});

test("expired chapter-generation sessions are recovered without deleting saved work", () => {
  assert.match(migration, /recover_expired_studyspace_chapter_sessions/);
  assert.match(migration, /status = 'abandoned'/);
  assert.match(migration, /saved private sections were preserved/i);
  assert.match(migration, /studyspace-generation-session-recovery/);
});
