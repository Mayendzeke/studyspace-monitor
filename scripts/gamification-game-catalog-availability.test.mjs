import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261206000100_studyspace_game_catalog_availability.sql", import.meta.url),
  "utf8",
);

const fn = migration.slice(
  migration.indexOf("create or replace function public.get_studyspace_game_catalog_with_availability"),
  migration.indexOf("revoke all on function public.get_studyspace_game_catalog_with_availability"),
);

test("catalogue availability returns every active game card, including scored games awaiting content", () => {
  assert.match(fn, /returns table \([\s\S]*?has_approved_content boolean/);
  assert.match(fn, /from public\.studyspace_game_catalog c\s+where c\.is_active/);
  assert.doesNotMatch(fn, /where c\.is_active[\s\S]*?exists\s*\(/);
});

test("local-only games are playable while scored games require approved content for the learner age", () => {
  assert.match(fn, /when c\.game_mode = 'local_only' then true/);
  assert.match(fn, /q\.approval_status = 'approved'/);
  assert.match(fn, /not q\.needs_educator_review/);
  assert.match(fn, /v_learner_age between q\.min_age and q\.max_age/);
  assert.match(fn, /q\.content_language = 'English'/);
  assert.match(fn, /join private\.studyspace_game_answer_keys k on k\.question_id = q\.id/);
});

test("the catalogue never returns challenge or answer-key material", () => {
  assert.doesNotMatch(fn, /returns table \([\s\S]*?challenge jsonb/i);
  assert.doesNotMatch(fn, /answer_key\s*(?:,|\))/i);
  assert.match(fn, /has_approved_content boolean/);
});

test("the catalogue is restricted to active learners and authenticated execution", () => {
  assert.match(fn, /v_user is null or not public\.is_active_studyspace_learner\(\)/);
  assert.match(fn, /p\.role = 'learner'/);
  assert.match(migration, /security definer/i);
  assert.match(migration, /set search_path = pg_catalog/i);
  assert.match(migration, /revoke all on function public\.get_studyspace_game_catalog_with_availability\(\) from public, anon, authenticated/);
  assert.match(migration, /grant execute on function public\.get_studyspace_game_catalog_with_availability\(\) to authenticated/);
});
