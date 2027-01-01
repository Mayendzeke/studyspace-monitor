import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("supabase/functions/mia-monitor-assistant/index.ts", "utf8");
const provider = readFileSync("supabase/functions/mia-monitor-assistant/provider.ts", "utf8");

test("Monitor MIA uses Gemini response normalization with Gemma 4 fallback", () => {
  assert.ok(source.includes("generateWithFallback(prompt"), "Monitor MIA must use the shared provider adapter.");
  assert.ok(source.includes("systemPrompt: system"), "MIA policy must be passed separately from chat history.");
  assert.ok(provider.includes('systemInstruction: { parts: [{ text: options.systemPrompt }] }'), "Gemini must receive a trusted system instruction.");
  assert.ok(provider.includes("candidate?.content?.parts"), "Gemini candidate content parts must be parsed.");
  assert.ok(provider.includes('typeof part?.text === "string"'), "MIA must extract text from typed content parts.");
  assert.ok(provider.includes('.join("\\n")'), "MIA must separate content parts with one escaped newline.");
  assert.ok(provider.includes("if (!text) throw new Error("), "MIA must fail clearly when no usable text is returned.");
  assert.ok(provider.includes("Gemini primary failed"), "Gemini failures must be reported before fallback errors.");
  assert.ok(provider.includes("Cloudflare Workers AI · Gemma 4"), "The Cloudflare backup must be identified.");
  assert.ok(provider.includes("callGemma(prompt, config)"), "The backup must be attempted automatically.");
  assert.ok(provider.includes("fallbackUsed: true"), "Fallback use must be recorded.");
  assert.ok(provider.includes("ProviderSafetyError"), "Safety refusals must never fall through to another provider.");
});

test("Administrator MIΛ supports both education and authorised platform operations", () => {
  assert.ok(source.includes("platform administration and technical operations"));
  assert.ok(source.includes("For education work"));
  assert.ok(source.includes("Do not redirect a legitimate Study Space technical-operations question into lesson planning."));
});


test("ordinary Monitor MIΛ chat uses low thinking and keeps required audit logging", () => {
  assert.ok(source.includes("guidedLongOutput ? 6000 : 1800"));
  assert.ok(source.includes("systemPrompt: system"));
  assert.ok(source.includes("lowThinking: true"));
  assert.ok(source.includes("requestBudgetMs: guidedLongOutput ? GEMINI_REQUEST_BUDGET_MS : 18_000"));
  assert.match(source, /const \[auditResult\] = await Promise\.all\(/);
  assert.match(source, /recordProviderEvent\("administrator_assistant", generationStartedAt, generated\)/);
  assert.match(source, /auditResult\.error/);
});

test("guided lessons, assessments and worksheets receive a longer completion budget", () => {
  assert.match(source, /message\.length > 24000/);
  assert.match(source, /guidedLongOutput/);
  assert.ok(source.includes("maxTokens: guidedLongOutput ? 6000 : 1800"));
});


test("Monitor chat and health responses expose the actual responding provider", () => {
  assert.match(source, /fallbackReason: active\.fallbackReason \?\? null/);
  assert.match(source, /fallbackReason: generated\.fallbackReason \?\? null/);
  assert.match(source, /provider: generated\.provider/);
  assert.match(source, /model: generated\.model/);
  assert.match(source, /fallbackUsed: generated\.fallbackUsed/);
});
