import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/20261208130001_optimize_auth_rls_initplans.sql", import.meta.url), "utf8");

const expectedPolicies = [
  "learner_practice_requests_admin_read",
  "main_user_roles_read",
  "monitor_finance_entries_insert",
  "monitor_finance_entries_update",
  "student_assessment_activity_admin_read",
  "studyspace educators admin mfa create pending",
  "studyspace educators admin mfa read",
  "studyspace content audit admin mfa read",
  "studyspace content reviews admin mfa read",
  "studyspace content reviews verified reviewer scope",
  "studyspace game questions admin mfa edit drafts",
  "studyspace game questions admin mfa insert drafts",
  "studyspace game questions admin mfa read",
];

test("all identified request-scoped RLS policies are optimised", () => {
  for (const policy of expectedPolicies) assert.ok(migration.includes(policy), `Missing policy: ${policy}`);
  assert.equal((migration.match(/ALTER POLICY/gi) || []).length, expectedPolicies.length);
});

test("auth context is evaluated through statement-level scalar subqueries", () => {
  const policySql = migration.replace(/--.*$/gm, "");
  assert.doesNotMatch(policySql, /(?<!SELECT )auth\.(?:uid|jwt)\(\)/i);
});

test("finance restrictions and MFA gates remain in place", () => {
  for (const phrase of ["finance.manage", "momo:%", "%subscription%", "main_is_founder()", "aal2", "needs_educator_review = true", "status = 'verified'"]) {
    assert.ok(migration.includes(phrase), `Missing preserved restriction: ${phrase}`);
  }
});
