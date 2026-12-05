import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261205220935_20261205120003_studyspace_gamification_rpc_rate_limits.sql", import.meta.url),
  "utf8",
);

test("learner progress RPC is volatile so its database rate limit can be enforced", () => {
  assert.match(migration, /create or replace function public\.get_studyspace_gamification_summary\(\)[\s\S]*?language plpgsql\s+security definer/i);
  assert.match(migration, /enforce_studyspace_gamification_rate_limit\('progress_read', 30, 60\)/);
  assert.match(migration, /floor\(sqrt\(v_xp::numeric \/ 100\)\)::integer \+ 1/);
  assert.match(migration, /100 \* \(v_level - 1\) \* \(v_level - 1\)/);
});

test("leaderboard visibility changes are rate limited and require separate guardian consent", () => {
  assert.match(migration, /enforce_studyspace_gamification_rate_limit\('leaderboard_read', 10, 60\)/);
  assert.match(migration, /private\.studyspace_leaderboard_eligible\(v_user\)/);
  assert.doesNotMatch(migration, /studyspace_peer_chat_eligible/);
  assert.match(migration, /grant execute on function public\.set_studyspace_leaderboard_visibility\(boolean\) to authenticated/);
});
