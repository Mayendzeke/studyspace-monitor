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
  assert.match(avatar, /mia-graduate-avatar\\.svg/);
  assert.match(studio, /<MiaAvatar size=\\{36\\}/);
  assert.match(studio, /<MiaAvatar size=\\{24\\}/);
  assert.doesNotMatch(studio, /Sparkles|<Bot\\b/);
  assert.match(app, /label === 'MIΛ' \\? <MiaAvatar size=\\{18\\} \\/>/);
  assert.match(app, /item\\.page === 'MIΛ' \\? <MiaAvatar size=\\{20\\} \\/>/);
});

test("Monitor provider health reports the active Gemini model and actual provider result", () => {
  assert.doesNotMatch(studio, /Gemini 2\\.5 Flash/);
  assert.match(studio, /providerHealth\\.providers\\.gemini\\.model/);
  assert.match(studio, /Live response verified/);
  assert.match(studio, /Gemini did not complete this test/);
});

test("Monitor MIΛ can answer authorised platform operations questions", () => {
  assert.match(assistant, /platform administration and technical operations/);
  assert.match(assistant, /Supabase Edge Functions/);
  assert.match(assistant, /Do not begin with a generic introduction/);
});

test("Gemini retries temporary service failures with a bounded three-attempt policy", () => {
  assert.match(provider, /const maxAttempts = 3/);
  assert.match(provider, /\\[502, 503, 504\\]/);
  assert.match(provider, /Math\\.pow\\(2, attempt\\)/);
  assert.match(provider, /three bounded attempts/);
});
