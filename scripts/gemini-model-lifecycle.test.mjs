import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const providerPaths = [
  "supabase/functions/assessment-scheduler/ai-provider.ts",
  "supabase/functions/generate-homework/provider.ts",
  "supabase/functions/generate-lesson-recap/provider.ts",
  "supabase/functions/mia-monitor-assistant/provider.ts",
];

test("all Gemini-backed Monitor functions use the active stable Flash model", () => {
  for (const path of providerPaths) {
    const source = readFileSync(path, "utf8");
    assert.match(source, /GEMINI_MODEL = "gemini-3\.8-flash"/, path);
    assert.doesNotMatch(source, /gemini-2\.5-flash/, path);
  }
});

test("assessment generation retains its Gemma 4 backup when Gemini is unavailable", () => {
  const source = readFileSync(providerPaths[0], "utf8");
  assert.match(source, /export const GEMMA_MODEL = "@cf\/google\/gemma-4-26b-a4b-it"/);
  assert.match(source, /await callGemma\(messages, config\)/);
  assert.match(source, /Gemma 4 backup completed the assessment/);
});
