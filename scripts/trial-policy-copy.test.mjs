import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("supabase/functions/manage-learner-account/index.ts", "utf8");
const subscriptions = readFileSync("src/components/SubscriptionsPage.tsx", "utf8");

test("admin subscription validation describes the automatic 48-hour free trial", () => {
  assert.match(source, /The 48-hour free trial is automatic/);
  assert.match(subscriptions, /48-hour Free Trial/);
  assert.doesNotMatch(source + subscriptions, /7-day free trial|7-day Free Trial/i);
});
