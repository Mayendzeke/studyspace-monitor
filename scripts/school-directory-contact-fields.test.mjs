import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync("supabase/migrations/20261208121654_studyspace_institution_contact_fields.sql", "utf8").toLowerCase();
const manager = readFileSync("src/components/EducationDirectoryManager.tsx", "utf8");

test("school directory contact fields are additive and nullable", () => {
  assert.match(migration, /add column if not exists postal_address text/);
  assert.match(migration, /add column if not exists telephone text/);
  assert.match(migration, /add column if not exists mobile_phone text/);
});

test("the official EMIS parser maps postal, telephone and cell phone columns without inventing missing values", () => {
  assert.match(manager, /postal_address:row\.postalAddress/);
  assert.match(manager, /telephone:row\.telephone/);
  assert.match(manager, /mobile_phone:row\.cellPhone/);
  assert.match(manager, /postalAddress:values\[2\]\.trim\(\)\|\|null/);
  assert.match(manager, /telephone:values\[4\]\.trim\(\)\|\|null/);
  assert.match(manager, /cellPhone:values\[5\]\.trim\(\)\|\|null/);
  assert.match(manager, /Missing source fields remain blank/);
});
