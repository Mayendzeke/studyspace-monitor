import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/20261212020000_studyspace_game_question_rotation.sql", import.meta.url), "utf8");

test("verified game challenge selection prefers unused approved questions per learner and game", () => {
  assert.match(migration, /pg_advisory_xact_lock/i);
  assert.match(migration, /hashtextextended\(v_user::text \|\| ':game-question:' \|\| p_game_key/i);
  assert.match(migration, /previous\.learner_id\s*=\s*v_user/i);
  assert.match(migration, /previous\.question_id\s*=\s*q\.id/i);
  assert.match(migration, /previous\.status\s+in\s*\('started',\s*'completed'\)/i);
  assert.match(migration, /order by\s+case when not exists/i);
  assert.match(migration, /q\.approval_status\s*=\s*'approved'/i);
  assert.match(migration, /private\.studyspace_game_answer_keys/i);
  assert.match(migration, /revoke all on function public\.start_studyspace_game/i);
});
