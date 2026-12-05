import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261205220924_20261205120001_studyspace_badges_and_leaderboard.sql", import.meta.url),
  "utf8",
);

test("badge awards are server-owned, idempotent, and use the existing XP/activity sources", () => {
  assert.match(migration, /private\.evaluate_studyspace_badges/);
  assert.match(migration, /public\.student_xp_events/);
  assert.match(migration, /public\.student_daily_activity/);
  assert.match(migration, /on conflict \(learner_id, badge_key\) do nothing/);
  assert.match(migration, /revoke all on function private\.evaluate_studyspace_badges\(uuid\) from public, anon, authenticated/);
});

test("badge reads are learner-scoped and rate limited", () => {
  assert.match(migration, /enforce_studyspace_gamification_rate_limit\('badge_read', 30, 60\)/);
  assert.match(migration, /where b\.learner_id = v_user/);
  assert.match(migration, /grant execute on function public\.get_studyspace_my_badges\(\) to authenticated/);
});

test("leaderboard is opt-in, guardian-aware, and does not expose learner identifiers", () => {
  assert.match(migration, /is_visible boolean not null default false/);
  assert.match(migration, /private\.studyspace_leaderboard_eligible\(v_user\)/);
  assert.match(migration, /private\.studyspace_leaderboard_eligible\(p\.id\)/);
  assert.match(migration, /leaderboard_consent_given = true/);
  assert.match(migration, /leaderboard_consent_recorded_at is not null/);
  assert.match(migration, /terms_accepted_at is not null/);
  assert.match(migration, /terms_version in \('2026-11-09-v8', '2026-11-24-v9'\)/);
  assert.match(migration, /subscription_expires_at > now\(\)/);
  assert.match(migration, /trial_expires_at > now\(\)/);
  const visibility = readFileSync(new URL("../supabase/migrations/20261205220930_20261205120002_studyspace_leaderboard_visibility_read.sql", import.meta.url), "utf8");
  assert.match(visibility, /not private\.studyspace_leaderboard_eligible\(v_user\)/);
  assert.match(visibility, /learner_leaderboard_visibility_cleared_after_consent_change/);
  assert.doesNotMatch(migration, /studyspace_peer_chat_eligible/);
  assert.match(migration, /enforce_studyspace_gamification_rate_limit\('leaderboard_read', 10, 60\)/);
  assert.match(migration, /returns table \(rank integer, display_name text, institution text, total_xp bigint, level integer\)/);
  assert.doesNotMatch(migration, /returns table\s*\([^)]*learner_id/i);
});

test("guardian consent for peer chat is not reused as consent for leaderboard disclosure", () => {
  assert.match(migration, /add column if not exists leaderboard_consent_given boolean not null default false/);
  const sessions = readFileSync(new URL("../supabase/migrations/20261205220941_20261205120004_studyspace_scored_game_sessions.sql", import.meta.url), "utf8");
  assert.match(sessions, /learner_leaderboard_display/);
  assert.match(sessions, /submit_studyspace_guardian_link_consent_v2/);
  assert.match(sessions, /activate_studyspace_minor_learner_v2/);
  assert.match(sessions, /grant execute on function public\.submit_studyspace_guardian_link_consent_v2[\s\S]*to service_role/);
});

test("guardian leaderboard consent can be withdrawn by an MFA-protected administrator", () => {
  const sessions = readFileSync(new URL("../supabase/migrations/20261205220941_20261205120004_studyspace_scored_game_sessions.sql", import.meta.url), "utf8");
  const edge = readFileSync(new URL("../supabase/functions/manage-guardian-verification/index.ts", import.meta.url), "utf8");
  const page = readFileSync(new URL("../src/components/GuardianVerificationPage.tsx", import.meta.url), "utf8");
  assert.match(sessions, /revoke_studyspace_guardian_leaderboard_consent_v2/);
  assert.match(sessions, /grant execute on function public\.revoke_studyspace_guardian_leaderboard_consent_v2\(uuid,uuid\)[\s\S]*to service_role/);
  assert.match(edge, /list_leaderboard_consents/);
  assert.match(edge, /revoke_leaderboard_consent/);
  assert.match(edge, /revoke_studyspace_guardian_leaderboard_consent_v2/);
  assert.match(page, /Active guardian leaderboard permissions/);
  assert.match(page, /Confirm withdrawal/);
});

test("new public tables have timestamps and no client write grants", () => {
  for (const table of ["student_badge_definitions", "student_badges", "student_leaderboard_preferences"]) {
    assert.match(migration, new RegExp("create table if not exists public\\." + table));
  }
  assert.match(migration, /created_at timestamptz not null default now\(\)/);
  assert.match(migration, /updated_at timestamptz not null default now\(\)/);
  assert.match(migration, /revoke all on public\.student_badges from public, anon, authenticated/);
  assert.match(migration, /revoke all on public\.student_leaderboard_preferences from public, anon, authenticated/);
});
