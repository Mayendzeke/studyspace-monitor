import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const mia = readFileSync("supabase/functions/mia-assistant/index.ts", "utf8");
const scheduler = readFileSync("supabase/functions/assessment-scheduler/index.ts", "utf8");

test("MIΛ activates a strict SiSwati-only mode for SiSwati learning activity", () => {
  assert.match(mia, /siswatiActivityPattern/);
  assert.match(mia, /learningLanguage\?: string/);
  assert.match(mia, /body\.learningLanguage === "SiSwati"/);
  assert.match(mia, /STRICT SISWATI ACTIVITY MODE IS ACTIVE/);
  assert.match(mia, /every learner-facing word in SiSwati/i);
  assert.match(mia, /learningLanguage: siswatiActivity \? "SiSwati"/);
});

test("assessment generation keeps every learner-visible field in SiSwati", () => {
  assert.match(scheduler, /STRICT SISWATI-ONLY ASSESSMENT MODE/);
  assert.match(scheduler, /question prompts, multiple-choice options, matching pairs/);
  assert.match(scheduler, /source_evidence as an exact excerpt in the original language/);
});

