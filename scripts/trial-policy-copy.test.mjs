import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("supabase/functions/manage-learner-account/index.ts", "utf8");
const subscriptions = readFileSync("src/components/SubscriptionsPage.tsx", "utf8");

test("admin subscription validation describes the automatic thirty-day free trial", () => {
  assert.match(source, /The 30-day free trial is automatic/);
  assert.match(subscriptions, /trialDurationDays/);
  assert.match(subscriptions, /trialDurationDays \+ "-day Free Trial"/);
  assert.doesNotMatch(source + subscriptions, /48-hour free trial|48-hour Free Trial/i);
});
