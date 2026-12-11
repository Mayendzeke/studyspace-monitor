import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync("supabase/migrations/20261208123205_studyspace_game_submission_badge_response.sql", "utf8").toLowerCase();

test("game badge response wraps the server-scored submission RPC", () => {
  assert.match(sql, /submit_studyspace_game_with_badges/);
  assert.match(sql, /public\.submit_studyspace_game\(/);
  assert.match(sql, /new_badges jsonb/);
  assert.match(sql, /auth\.uid\(\)/);
  assert.match(sql, /grant execute/);
  assert.doesNotMatch(sql, /p_xp_awarded/);
});
