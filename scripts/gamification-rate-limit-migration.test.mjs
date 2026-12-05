import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261205220918_20261205120000_studyspace_gamification_rate_limits.sql", import.meta.url),
  "utf8",
);

test("gamification rate limits are stored in a private, RLS-protected table", () => {
  assert.match(migration, /create table if not exists private\.studyspace_gamification_rate_limits/);
  assert.match(migration, /alter table private\.studyspace_gamification_rate_limits enable row level security/);
  assert.match(migration, /revoke all on private\.studyspace_gamification_rate_limits from public, anon, authenticated/);
});

test("rate limiter is learner-scoped, transaction-safe, and bounded", () => {
  assert.match(migration, /auth\.uid\(\)/);
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(migration, /hashtextextended/);
  assert.match(migration, /p_limit > 60/);
  assert.match(migration, /p_window_seconds > 3600/);
  assert.match(migration, /for update/);
});

test("rate limiter rejects unknown actions and does not reveal learner identifiers", () => {
  assert.match(migration, /'game_start', 'game_submit', 'game_guess', 'leaderboard_read', 'badge_read', 'progress_read'/);
  assert.match(migration, /Too many requests\. Please wait before trying again\./);
  assert.doesNotMatch(migration, /returning\s+learner_id/i);
  assert.match(migration, /revoke all on function private\.enforce_studyspace_gamification_rate_limit/);
});

test("rate-limit counters include created_at and updated_at and have a rollback note", () => {
  assert.match(migration, /created_at timestamptz not null default now\(\)/);
  assert.match(migration, /updated_at timestamptz not null default now\(\)/);
  assert.match(migration, /-- Rollback:/);
});
