import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const handler = readFileSync(new URL("../supabase/functions/mia-monitor-assistant/index.ts", import.meta.url), "utf8");
const provider = readFileSync(new URL("../supabase/functions/mia-monitor-assistant/provider.ts", import.meta.url), "utf8");

test("story generation is a separate content.manage action protected by administrator MFA", () => {
  assert.match(handler, /authorizeAdmin\(request, body\.action === "generate_story_draft" \? "content\.manage" : "ai\.manage"\)/);
  assert.match(handler, /body\.action === "generate_story_draft"/);
  assert.match(handler, /exactly 6 comprehension\/revision questions/);
  assert.match(handler, /rawQuestions\.length !== 6/);
  assert.match(handler, /question_count_per_chapter: 6/);
  assert.match(handler, /getProviderStatus\(\)/);
  assert.match(handler, /providerStatus\.gemini\.configured/);
});

test("story generation uses Gemini Free Tier only and never falls back to a paid provider", () => {
  assert.match(handler, /generateWithGeminiOnly\(/);
  assert.match(handler, /will not switch to a paid fallback/);
  assert.match(provider, /export async function generateWithGeminiOnly/);
  assert.doesNotMatch(provider.slice(provider.indexOf("export async function generateWithGeminiOnly")), /callGemma\(/);
});

test("generated manuscripts and questions remain drafts until editorial review", () => {
  assert.match(handler, /status: "draft"/);
  assert.match(handler, /language === "siSwati" \? "pending" : "not_required"/);
  assert.match(handler, /Nothing was published/);
  assert.match(handler, /save_studyspace_book_question_answer_key/);
  assert.match(handler, /story_generation_gemini_free/);
});

test("answer keys are saved through the MFA-checked private-answer RPC, not public question rows", () => {
  assert.match(handler, /p_answer_key: answer\.answer_key/);
  assert.match(handler, /p_accepted_answers: answer\.accepted_answers/);
  assert.doesNotMatch(handler, /questionInsertRows\.push\(\{[^}]*answer_key/s);
});
