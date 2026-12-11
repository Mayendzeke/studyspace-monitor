import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/20261211030000_studyspace_lab_activity_attempt_fields.sql", import.meta.url), "utf8");

test("activity attempts extend the existing Lab practice table without replacing it", () => {
  assert.match(migration, /alter table public\.lab_practice_attempts/);
  for (const field of ["activity_id", "correct", "hints_used", "assessment_type", "assignment_id"]) {
    assert.ok(migration.includes("add column if not exists " + field));
  }
  assert.match(migration, /assessment_type in \('personal_practice', 'assigned_practical'\)/);
});

test("activity attempts remain formative and do not alter official assessment records", () => {
  assert.match(migration, /never an official school mark/);
  assert.doesNotMatch(migration, /official_marks|exercise_attempts|assessment_results/i);
});

test("existing RLS policies are preserved by this additive migration", () => {
  assert.doesNotMatch(migration, /disable row level security|drop policy|create policy/i);
  assert.match(migration, /owner-manage RLS policy/);
  assert.match(migration, /MFA-verified administrator read policy/);
});
