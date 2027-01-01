import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const avatar = read("src/components/MiaAvatar.tsx");
const studio = read("src/components/MiaStudio.tsx");
const app = read("src/App.tsx");
const provider = read("supabase/functions/mia-monitor-assistant/provider.ts");
const assistant = read("supabase/functions/mia-monitor-assistant/index.ts");

test("Monitor MIΛ uses the shared graduate avatar instead of generic AI sparkles", () => {
  assert.ok(avatar.includes("mia-graduate-avatar.svg"));
  assert.ok(studio.includes("<MiaAvatar size={36}/>"));
  assert.ok(studio.includes("<MiaAvatar size={24}/>"));
  assert.ok(!studio.includes("Sparkles"));
  assert.ok(!studio.includes("<Bot"));
  assert.ok(app.includes("label === 'MIΛ' ? <MiaAvatar size={18}/>"));
  assert.ok(app.includes("item.page === 'MIΛ' ? <MiaAvatar size={20}/>"));
});

test("Monitor provider health reports the active Gemini model and actual provider result", () => {
  assert.ok(!studio.includes("Gemini 2.5 Flash"));
  assert.ok(studio.includes("providerHealth.providers.gemini.model"));
  assert.ok(studio.includes("live response verified"));
  assert.ok(studio.includes("did not complete the last live test"));
  assert.ok(studio.includes("providerHealth.fallbackReason"));
});

test("Monitor MIΛ can answer authorised platform operations questions", () => {
  assert.ok(assistant.includes("platform administration and technical operations"));
  assert.ok(assistant.includes("Supabase Edge Functions"));
  assert.ok(assistant.includes("Do not begin with a generic introduction"));
});

test("Gemini retries temporary service failures with a bounded three-attempt policy", () => {
  assert.ok(provider.includes("const maxAttempts = 3"));
  assert.ok(provider.includes("[502, 503, 504]"));
  assert.ok(provider.includes("Math.pow(2, attempt)"));
  assert.ok(provider.includes("three bounded attempts"));
});
