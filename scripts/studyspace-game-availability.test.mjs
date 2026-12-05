import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261205222811_20261206190000_studyspace_game_catalog_availability.sql", import.meta.url),
  "utf8",
);

test("full game catalogue is returned only to an active learner", () => {
  assert.match(migration, /create or replace function public\.get_studyspace_game_catalog_with_availability\(\)/);
  assert.match(migration, /returns table \([\s\S]*has_approved_content boolean/);
  assert.match(migration, /security definer/);
  assert.match(migration, /set search_path = pg_catalog/);
  assert.match(migration, /auth\.uid\(\)/);
  assert.match(migration, /public\.is_active_studyspace_learner\(\)/);
  assert.match(migration, /c\.is_active/);
});

test("availability requires age-eligible approved content and a private answer key", () => {
  assert.match(migration, /join private\.studyspace_game_answer_keys k on k\.question_id = q\.id/);
  assert.match(migration, /q\.approval_status = 'approved'/);
  assert.match(migration, /not q\.needs_educator_review/);
  assert.match(migration, /v_learner_age between q\.min_age and q\.max_age/);
  assert.match(migration, /when c\.game_mode = 'local_only' then true/);
  assert.doesNotMatch(migration, /k\.answer_key/);
});

test("anonymous callers cannot execute the catalogue availability RPC", () => {
  assert.match(migration, /revoke all on function public\.get_studyspace_game_catalog_with_availability\(\) from public, anon/);
  assert.match(migration, /grant execute on function public\.get_studyspace_game_catalog_with_availability\(\) to authenticated/);
});
