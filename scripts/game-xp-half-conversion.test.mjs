import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync("supabase/migrations/20261208180000_studyspace_game_xp_unbounded_half_conversion.sql", "utf8");

test("raw game XP is the server-verified score, not an unapproved fixed award", () => {
  assert.match(sql, /v_raw_award := greatest\(0, v_session\.max_score\)/);
  assert.doesNotMatch(sql, /v_raw_xp_today|least\(10|100\s*-\s*v_raw_xp_today/);
});

test("the learner's cumulative game XP is settled at exactly fifty percent", () => {
  assert.match(sql, /private\.settle_studyspace_game_xp\(v_user\)/);
  assert.match(sql, /conversion_ratio', 0\.5/);
  assert.match(sql, /on conflict \(session_id\) do nothing/);
});

test("only authenticated learners can submit server-verified results", () => {
  assert.match(sql, /is_active_studyspace_learner\(\)/);
  assert.match(sql, /revoke all on function public\.submit_studyspace_game/);
  assert.match(sql, /grant execute on function public\.submit_studyspace_game[^;]*to authenticated/);
});
