// Gemini 2.5 Flash retired on 20 October 2026. Use the current stable Flash model.
export const GEMINI_MODEL = "gemini-3.8-flash";
export const GEMMA_MODEL = "@cf/google/gemma-4-26b-a4b-it";

export type ProviderMessage = { role: "system" | "user" | "assistant" | "model"; content: unknown };
export type ProviderResult = {
  text: string;
  provider: "Google Gemini API" | "Cloudflare Workers AI";
  model: string;
  fallbackUsed: boolean;
  providerNotice: string | null;
};
type GenerationOptions = { maxTokens?: number; jsonMode?: boolean; requiredJsonKeys?: string[] };

function geminiKey(): string {
  return Deno.env.get("GEMINI_API_KEY")?.trim() ?? "";
}
function cloudflareCredentials() {
  return {
    accountId: Deno.env.get("CLOUDFLARE_ACCOUNT_ID")?.trim() ?? "",
    apiToken: Deno.env.get("CLOUDFLARE_API_TOKEN")?.trim() ?? "",
  };
}
function cleanJsonText(value: string): string {
  return value.trim().replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/^\x60\x60\x60(?:json)?\s*/i, "").replace(/\s*\x60\x60\x60$/, "").trim();
}
function validateOutput(value: string, jsonMode: boolean, providerName: string, requiredKeys: string[] = []): string {
  const clean = value.trim();
  if (!clean) throw new Error(providerName + " returned an empty response.");
  if (!jsonMode) return clean;
  try {
    const parsed = JSON.parse(cleanJsonText(clean));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Expected a JSON object.");
    const missing = requiredKeys.filter(key => !Object.prototype.hasOwnProperty.call(parsed, key));
    if (missing.length) throw new Error("Missing fields: " + missing.join(", "));
    return cleanJsonText(clean);
  } catch {
    throw new Error(providerName + " returned malformed or incomplete structured output.");
  }
}
function geminiResponseText(payload: any): string {
  const candidate = Array.isArray(payload?.candidates) ? payload.candidates[0] : undefined;
  const finishReason = String(candidate?.finishReason ?? "").toUpperCase();
  const blockReason = String(payload?.promptFeedback?.blockReason ?? "").toUpperCase();
  if (finishReason === "SAFETY" || blockReason) throw new Error("Gemini declined this assessment request under its safety rules.");
  if (!candidate) throw new Error("Gemini returned no assessment candidate.");
  if (finishReason === "MAX_TOKENS") throw new Error("Gemini reached its output limit before completing the assessment.");
  const parts = candidate?.content?.parts;
  const text = Array.isArray(parts) ? parts.map((part: any) => typeof part?.text === "string" ? part.text : "").filter(Boolean).join("\n").trim() : "";
  if (!text) throw new Error("Gemini returned no readable assessment content.");
  return text;
}
function completionText(payload: any): string {
  const choice = Array.isArray(payload?.choices) ? payload.choices[0] : undefined;
  const raw = choice?.message?.content;
  return typeof raw === "string" ? raw.trim()
    : Array.isArray(raw) ? raw.map((part: any) => typeof part === "string" ? part : typeof part?.text === "string" ? part.text : "").join("\n").trim()
    : typeof choice?.text === "string" ? choice.text.trim() : "";
}
async function callGemini(messages: ProviderMessage[], options: Required<GenerationOptions>): Promise<string> {
  const key = geminiKey();
  if (!key) throw new Error("GEMINI_API_KEY is not configured.");
  const systemPrompt = messages.filter(item => item.role === "system")
    .map(item => typeof item.content === "string" ? item.content : JSON.stringify(item.content)).join("\n\n").slice(0, 18000);
  const contents = messages.filter(item => item.role !== "system").map(item => ({
    role: item.role === "assistant" || item.role === "model" ? "model" : "user",
    parts: [{ text: typeof item.content === "string" ? item.content : JSON.stringify(item.content) }],
  }));
  let response: Response;
  try {
    response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + GEMINI_MODEL + ":generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      signal: AbortSignal.timeout(55000),
      body: JSON.stringify({
        ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
        contents,
        generationConfig: {
          maxOutputTokens: options.maxTokens,
          temperature: 0.25,
          ...(options.jsonMode ? { responseMimeType: "application/json" } : {}),
        },
      }),
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) throw new Error("Gemini timed out after 55 seconds.");
    throw new Error("Gemini could not be reached.");
  }
  const raw = await response.text();
  let payload: any = {};
  try { payload = JSON.parse(raw); } catch { /* Normalise below. */ }
  if (!response.ok) {
    const details = String(payload?.error?.message ?? "").replace(/\s+/g, " ").slice(0, 180);
    throw new Error("Gemini API returned HTTP " + response.status + (details ? ": " + details : "."));
  }
  return validateOutput(geminiResponseText(payload), options.jsonMode, "Gemini", options.requiredJsonKeys);
}
async function callGemma(messages: ProviderMessage[], options: Required<GenerationOptions>): Promise<string> {
  const { accountId, apiToken } = cloudflareCredentials();
  if (!accountId || !apiToken) throw new Error("Cloudflare Workers AI · Gemma 4 is not configured.");
  const apiMessages = messages.map(item => ({
    role: item.role === "model" ? "assistant" : item.role,
    content: typeof item.content === "string" ? item.content : JSON.stringify(item.content),
  }));
  let response: Response;
  try {
    response = await fetch("https://api.cloudflare.com/client/v4/accounts/" + encodeURIComponent(accountId) + "/ai/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": "Bearer " + apiToken, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(45000),
      body: JSON.stringify({
        model: GEMMA_MODEL,
        messages: apiMessages,
        max_completion_tokens: Math.min(options.maxTokens, 6000),
        temperature: 0.25,
        stream: false,
        store: false,
        chat_template_kwargs: { enable_thinking: false, clear_thinking: true },
        ...(options.jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) throw new Error("Gemma 4 backup timed out after 45 seconds.");
    throw new Error("Cloudflare Workers AI could not be reached.");
  }
  const raw = await response.text();
  let payload: any = {};
  try { payload = JSON.parse(raw); } catch { /* Normalise below. */ }
  if (!response.ok) {
    const details = String(payload?.error?.message ?? (Array.isArray(payload?.errors) ? payload.errors.map((item: any) => item?.message ?? "").filter(Boolean).join("; ") : "")).replace(/\s+/g, " ").slice(0, 180);
    throw new Error("Gemma 4 backup returned HTTP " + response.status + (details ? ": " + details : "."));
  }
  const choice = Array.isArray(payload?.choices) ? payload.choices[0] : undefined;
  if (["length", "max_tokens"].includes(String(choice?.finish_reason ?? "").toLowerCase())) {
    throw new Error("Gemma 4 backup reached its output limit before completing the assessment.");
  }
  return validateOutput(completionText(payload), options.jsonMode, "Gemma 4", options.requiredJsonKeys);
}
export async function generateWithFallback(messages: ProviderMessage[], options: GenerationOptions = {}): Promise<ProviderResult> {
  const config: Required<GenerationOptions> = {
    maxTokens: Math.max(128, Math.min(6000, Math.floor(options.maxTokens ?? 2800))),
    jsonMode: options.jsonMode === true,
    requiredJsonKeys: Array.isArray(options.requiredJsonKeys) ? options.requiredJsonKeys.filter(key => typeof key === "string").slice(0, 20) : [],
  };
  let primaryFailure = "";
  if (geminiKey()) {
    try {
      const text = await callGemini(messages, config);
      return { text, provider: "Google Gemini API", model: GEMINI_MODEL, fallbackUsed: false, providerNotice: null };
    } catch (error) {
      primaryFailure = error instanceof Error ? error.message : "Gemini was unavailable.";
    }
  } else {
    primaryFailure = "GEMINI_API_KEY is not configured.";
  }
  try {
    const text = await callGemma(messages, config);
    return {
      text,
      provider: "Cloudflare Workers AI",
      model: GEMMA_MODEL,
      fallbackUsed: true,
      providerNotice: "Gemini was unavailable. StudySpace's Gemma 4 backup completed the assessment.",
    };
  } catch (error) {
    const backupFailure = error instanceof Error ? error.message : "Gemma 4 was unavailable.";
    throw new Error("StudySpace assessment generation is temporarily unavailable. Gemini: " + primaryFailure.slice(0, 220) + ". Gemma 4 backup: " + backupFailure.slice(0, 220));
  }
}
