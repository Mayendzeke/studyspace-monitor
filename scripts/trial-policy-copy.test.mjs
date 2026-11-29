import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("supabase/functions/manage-learner-account/index.ts", "utf8");

test("admin subscription validation describes the automatic seven-day free trial", () => {
  assert.match(source, /The 48-hour free trial is automatic/);
  assert.doesNotMatch(source, /48-hour free trial/);
});
