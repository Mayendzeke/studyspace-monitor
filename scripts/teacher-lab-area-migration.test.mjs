import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/20261211020000_studyspace_expand_teacher_lab_areas.sql", import.meta.url), "utf8");
const expected = ["maths","physics","chemistry","biology","environment","geography","business","accounting","computing","agriculture","engineering","languages","hospitality","design"];

test("teacher practical tables and lab controls accept every Student Lab area", () => {
  for (const area of expected) assert.ok(migration.includes("'" + area + "'"), "missing lab area " + area);
  assert.ok(migration.includes("alter table public.student_lab_work"));
  assert.ok(migration.includes("alter table public.lab_assignments"));
  assert.ok(migration.includes("alter table public.lab_controls"));
});

test("expanded lab areas preserve existing records and access policies", () => {
  assert.doesNotMatch(migration, /delete from|truncate|drop table|drop policy|disable row level security/i);
  assert.match(migration, /RLS policies are deliberately unchanged/);
});
