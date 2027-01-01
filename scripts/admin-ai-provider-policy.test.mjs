import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const adminFunctions = [
  "mia-monitor-assistant",
  "generate-lesson-recap",
  "generate-homework",
];

for (const name of adminFunctions) {
  const provider = readFileSync(`supabase/functions/${name}/provider.ts`, "utf8");
  const source = readFileSync(`supabase/functions/${name}/index.ts`, "utf8");

  test(`${name} exposes Gemini primary and Gemma 4 backup health`, () => {
    assert.ok(provider.includes('primary: "Google Gemini API (Free tier)"'));
    assert.ok(provider.includes('backup: "Cloudflare Workers AI · Gemma 4"'));
    assert.ok(provider.includes('export const GEMINI_MODEL = "gemini-3.8-flash"'));
    assert.ok(provider.includes('export const GEMMA_MODEL = "@cf/google/gemma-4-26b-a4b-it"'));
    assert.ok(provider.includes("gemini: { configured: Boolean(geminiKey()), model: GEMINI_MODEL }"));
    assert.ok(provider.includes("gemma: { configured: Boolean(cloudflare.accountId && cloudflare.apiToken), model: GEMMA_MODEL }"));
    assert.ok(provider.includes('Deno.env.get("GEMINI_API_KEY")'));
    assert.ok(provider.includes('Deno.env.get("CLOUDFLARE_ACCOUNT_ID")'));
    assert.ok(provider.includes('Deno.env.get("CLOUDFLARE_API_TOKEN")'));
    if (name === "mia-monitor-assistant") {
      assert.ok(provider.includes("GEMINI_REQUEST_BUDGET_MS = 115_000"));
      assert.ok(provider.includes("signal: AbortSignal.timeout(remainingMs)"));
      assert.ok(!provider.includes("AbortSignal.timeout(60000)"), "Reading Library generation must not retain the old 60-second timeout.");
      assert.ok(provider.includes("115-second generation budget"));
    } else {
      assert.ok(provider.includes("AbortSignal.timeout(60000)"));
    }
    if (name === "mia-monitor-assistant") {
      assert.ok(provider.includes("AbortSignal.timeout(backupTimeoutMs)"));
      assert.ok(provider.includes("Math.min(45_000, Math.floor(options.requestBudgetMs))"));
    } else {
      assert.ok(provider.includes("AbortSignal.timeout(45000)"));
    }
    assert.ok(!provider.includes("backup: \"Disabled\""));
    assert.ok(!provider.includes("No paid AI fallback is enabled"));
  });

  test(`${name} tries Gemini first and automatically falls back to Gemma 4`, () => {
    const generation = provider.slice(provider.indexOf("export async function generateWithFallback("));
    assert.ok(generation.indexOf("callGemini(prompt, config)") < generation.indexOf("callGemma(prompt, config)"));
    assert.ok(generation.includes("if (error instanceof ProviderSafetyError) throw error"));
    assert.ok(generation.includes("fallbackUsed: true"));
    assert.ok(generation.includes("Gemini was unavailable for this request"));
    assert.ok(generation.includes("if (config.googleSearch)"));
    assert.ok(generation.includes("Gemma backup does not provide"));
  });

  test(`${name} keeps personal-data restrictions and request auditing`, () => {
    assert.ok(provider.includes("assertNoPersonalIdentifiers"));
    assert.ok(source.includes("event_type: \"mia_admin_request\""), "Usage must still be audited.");
    assert.ok(source.includes('backup_provider: "Cloudflare Workers AI · Gemma 4"'));
    assert.ok(!source.includes("daily MIΛ limit of 80 requests"));
    assert.ok(!source.includes(">= 80"));
  });
}

test("Monitor MIΛ shows both hybrid providers without a daily request counter", () => {
  const source = readFileSync("supabase/functions/mia-monitor-assistant/index.ts", "utf8");
  const ui = readFileSync("src/components/MiaStudio.tsx", "utf8");
  assert.ok(!source.includes("remainingDailyRequests"));
  assert.ok(!ui.includes("requests left today"));
  assert.ok(!ui.includes("setRemaining("));
  assert.ok(ui.includes("Hybrid AI · Gemini primary · Gemma 4 fallback"));
  assert.ok(ui.includes("Cloudflare Workers AI · Gemma 4"));
  assert.ok(ui.includes("CLOUDFLARE_ACCOUNT_ID"));
});

test("learner MIΛ remains separate from the administrator hybrid system", () => {
  const source = readFileSync("supabase/functions/mia-assistant/index.ts", "utf8");
  const provider = readFileSync("supabase/functions/_shared/ai-provider.ts", "utf8");
  assert.ok(!source.includes("GEMINI_API_KEY"));
  assert.ok(!source.includes("mia-monitor-assistant"));
  assert.ok(source.includes('Deno.env.get("CLOUDFLARE_API_TOKEN")'), "Learner Cloudflare credentials are read server-side.");
  assert.ok(!source.includes(">= 20"), "Learner MIΛ must not add an application-level daily cap.");
  assert.ok(!source.includes("remainingDailyRequests"));
  assert.ok(source.includes("quotaManagedByProvider"));
  assert.ok(provider.includes("export const GEMMA_MODEL"));
  assert.ok(provider.includes("export const SECONDARY_MODEL"));
  assert.ok(provider.includes("@cf/qwen/qwen3.8-27b"));
});

test("new activations receive 720 hours while historical trial expiries remain unchanged", () => {
  const historical = readFileSync("supabase/migrations/20261130194026_studyspace_restore_seven_day_trial.sql", "utf8");
  const current = readFileSync("supabase/migrations/20261228151621_studyspace_30_day_trial_and_terms_v10.sql", "utf8");
  const subscriptions = readFileSync("src/components/SubscriptionsPage.tsx", "utf8");
  assert.ok(historical.includes("interval ''168 hours''"));
  assert.ok(historical.includes("interval ''48 hours''"));
  assert.ok(current.includes("interval ''720 hours''"));
  assert.ok(!/UPDATE public\\.profiles\\s+SET trial_expires_at/i.test(historical));
  assert.ok(!/UPDATE public\\.profiles\\s+SET trial_expires_at/i.test(current));
  assert.ok(subscriptions.includes("trialDurationDays"));
  assert.ok(subscriptions.includes('trialDurationDays + "-day Free Trial"'));
});
test("Monitor keeps its official brand and account identity in the sidebar without a top toolbar", () => {
  const app = readFileSync("src/App.tsx", "utf8");
  assert.doesNotMatch(app, /<header className="topbar"/);
  assert.ok(app.includes('monitor-brand-home-link'));
  assert.ok(app.includes("brand-logo-image"));
  assert.ok(app.includes("monitor-sidebar-profile"));
  assert.ok(!app.includes("monitor-top-profile-button"));
  assert.ok(!app.includes("monitor-sidebar-notifications"));
  assert.ok(app.includes("if (!mfaVerified) return <AdminMfaGate"));
  assert.ok(app.includes("<NotificationCenter />"));
  assert.ok(app.includes("<NotificationPreferencesPanel />"));
  assert.ok(app.indexOf("function SettingsPage") < app.indexOf("<NotificationCenter />"));
  assert.ok(app.includes('aria-label="Sign out"'));
});

test("Gemini 3.8 Flash low thinking is scoped to Monitor long-chapter generation", () => {
  for (const name of adminFunctions) {
    const provider = readFileSync(`supabase/functions/${name}/provider.ts`, "utf8");
    if (name === "mia-monitor-assistant") {
      assert.ok(provider.includes('thinkingConfig: { thinkingLevel: "LOW" }'));
      assert.ok(provider.includes("Math.min(65_536"));
      assert.ok(provider.includes("lowThinking: options.lowThinking === true"));
    } else {
      assert.ok(!provider.includes("thinkingLevel"), `${name} keeps its existing model-default thinking configuration.`);
      assert.ok(!provider.includes("thinkingConfig"), `${name} keeps its existing model-default thinking configuration.`);
    }
  }
});


test("interactive Monitor MIΛ uses a short primary and backup deadline while long generation retains its larger budget", () => {
  const assistant = readFileSync("supabase/functions/mia-monitor-assistant/index.ts", "utf8");
  const chat = assistant.slice(assistant.indexOf('const guidedLongOutput ='));
  const providerSource = readFileSync("supabase/functions/mia-monitor-assistant/provider.ts", "utf8");
  const providerTail = providerSource.slice(providerSource.indexOf('async function callGemma('));
  assert.ok(chat.includes('guidedLongOutput ? GEMINI_REQUEST_BUDGET_MS : 18_000'));
  assert.ok(assistant.includes('requestBudgetMs: 18_000'));
  assert.ok(providerTail.includes('Math.min(45_000, Math.floor(options.requestBudgetMs))'));
  assert.ok(assistant.includes('caller.auth.getUser(token)') && assistant.includes('caller.auth.mfa.getAuthenticatorAssuranceLevel(token)'));
  assert.ok(assistant.includes('Promise.all(['));
});

test("Monitor MIΛ defers PDF parsing until a PDF is uploaded", () => {
  const ui = readFileSync("src/components/MiaStudio.tsx", "utf8");
  assert.doesNotMatch(ui, /import \* as pdfjs from 'pdfjs-dist'/);
  assert.ok(ui.includes("await import('pdfjs-dist')"));
});


test("Monitor MIΛ exposes the actual model and the safe reason for automatic fallback", () => {
  const provider = readFileSync("supabase/functions/mia-monitor-assistant/provider.ts", "utf8");
  const assistant = readFileSync("supabase/functions/mia-monitor-assistant/index.ts", "utf8");
  const ui = readFileSync("src/components/MiaStudio.tsx", "utf8");
  assert.ok(provider.includes("function summarizeGeminiFailure(reason: string)"));
  assert.ok(provider.includes('return "Gemini returned HTTP " + status'));
  assert.ok(provider.includes("fallbackReason: summarizeGeminiFailure(primaryFailure)"));
  assert.ok(assistant.includes("fallbackReason: generated.fallbackReason ?? null"));
  assert.ok(assistant.includes("fallbackReason: active.fallbackReason ?? null"));
  assert.ok(ui.includes("GEMINI · PRIMARY"));
  assert.ok(ui.includes("GEMMA 4 · AUTOMATIC FALLBACK"));
  assert.ok(ui.includes("item.fallbackReason"));
  assert.ok(ui.includes("Trying Gemini first"));
});

test("AI status distinguishes a successful Gemma fallback from a successful Gemini primary", () => {
  const ui = readFileSync("src/components/MiaStudio.tsx", "utf8");
  assert.ok(ui.includes("Gemma 4 fallback verified · Gemini primary unavailable"));
  assert.ok(ui.includes("Gemini primary response verified"));
  assert.ok(ui.includes("successfully answered the last live test"));
});
