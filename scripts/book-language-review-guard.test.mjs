import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/20261208190001_require_siswati_language_review.sql", import.meta.url), "utf8");

test("siSwati manuscripts cannot be approved or published without a completed language review", () => {
  assert.match(migration, /NEW\.language = 'siSwati'/);
  assert.match(migration, /NEW\.status IN \('approved', 'published'\)/);
  assert.match(migration, /NEW\.language_review_status <> 'approved'/);
  assert.match(migration, /NEW\.language_reviewer_name/);
  assert.match(migration, /NEW\.language_reviewed_at IS NULL/);
  assert.match(migration, /BEFORE INSERT OR UPDATE OF language, status, language_review_status/);
});

test("language review guard is invoker-scoped and does not weaken existing RLS", () => {
  assert.match(migration, /SET search_path = pg_catalog, public/);
  const triggerDefinition = migration.split("-- Expose comprehension answer keys")[0];
  assert.doesNotMatch(triggerDefinition, /SECURITY DEFINER/i);
  assert.match(migration, /FUNCTION public.get_studyspace_book_question_answer_keys/);
  assert.match(migration, /IF NOT public.is_studyspace_admin\\(\\)/);
  assert.match(migration, /REVOKE ALL ON FUNCTION public.get_studyspace_book_question_answer_keys/);
  assert.match(migration, /ERRCODE = '23514'/);
});
