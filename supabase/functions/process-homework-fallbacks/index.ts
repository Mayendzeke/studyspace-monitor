import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { recordAiProviderEvent } from "../_shared/ai-telemetry.ts";

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const JOB_KEY = "studyspace-homework-fallbacks";
const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
const json = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers });

function namedKey(name: string): string {
  try { return JSON.parse(Deno.env.get(name) ?? "{}")?.default ?? ""; } catch { return ""; }
}
function serviceKey() {
  return namedKey("SUPABASE_SECRET_KEYS") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
}
function errorCode(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (/429|quota|rate.?limit/i.test(message)) return "rate_limited";
  if (/timeout|timed out|abort/i.test(message)) return "timeout";
  if (/credential|not configured|permission/i.test(message)) return "configuration_missing";
  if (/HTTP 4\d\d|safety|declined/i.test(message)) return "provider_rejected";
  if (/could not be saved|could not be delivered/i.test(message)) return "persistence_failed";
  return "provider_unavailable";
}
async function generate(prompt: string, imageUrl?: string): Promise<string> {
  const account = Deno.env.get("CLOUDFLARE_ACCOUNT_ID")?.trim();
  const token = Deno.env.get("CLOUDFLARE_API_TOKEN")?.trim();
  if (!account || !token) throw new Error("Cloudflare Workers AI is not configured.");

  const content: any[] = [{ type: "text", text: prompt }];
  if (imageUrl) content.push({ type: "image_url", image_url: { url: imageUrl } });
  const response = await fetch(
    "https://api.cloudflare.com/client/v4/accounts/" + encodeURIComponent(account) + "/ai/v1/chat/completions",
    {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(65000),
      body: JSON.stringify({
        model: MODEL,
        messages: [
          {
            role: "system",
            content: "You are MIΛ, a careful and supportive StudySpace homework tutor. This service is for educational purposes only: answer school or university coursework questions and explain concepts, methods and worked steps. If the request is not clearly educational or is unrelated to school or academic learning, refuse briefly and redirect the learner to a coursework question. Do not provide general personal, medical, legal, financial, political, relationship or other non-educational advice. Explain the method step by step at the learner's level, help them understand rather than encouraging copying, and state assumptions if a photo is unclear. Never invent a source or citation. Keep the answer focused and practical.",
          },
          { role: "user", content },
        ],
        max_completion_tokens: 1800,
        temperature: 0.25,
        stream: false,
        store: false,
        chat_template_kwargs: { enable_thinking: false, clear_thinking: true },
      }),
    },
  );
  const raw = await response.text();
  let payload: any = {};
  try { payload = JSON.parse(raw); } catch { /* provider returned non-JSON */ }
  const reference = response.headers.get("cf-ray") || "not-provided";
  if (!response.ok) throw new Error("Cloudflare Workers AI returned HTTP " + response.status + ". Reference: " + reference);

  const choice = Array.isArray(payload?.choices) ? payload.choices[0] : undefined;
  const body = choice?.message?.content;
  const value = typeof body === "string"
    ? body.trim()
    : Array.isArray(body)
      ? body.map((part: any) => typeof part === "string" ? part : typeof part?.text === "string" ? part.text : "").join("\n").trim()
      : typeof choice?.text === "string" ? choice.text.trim() : "";
  if (!value) throw new Error("MIΛ returned no readable explanation. Reference: " + reference);
  return value.slice(0, 9000);
}

type HomeworkRequest = {
  id: string;
  learner_id: string;
  question_text: string;
  image_path: string | null;
  fallback_attempts: number;
};

async function processClaimed(
  admin: any,
  row: HomeworkRequest,
  runId: string,
  startedAt: number,
): Promise<void> {
  try {
    let imageUrl: string | undefined;
    if (row.image_path) {
      const { data: signed, error: imageError } = await admin.storage
        .from("studyspace-homework-help")
        .createSignedUrl(row.image_path, 120);
      if (imageError || !signed?.signedUrl) {
        throw new Error("The uploaded homework image could not be opened for AI review.");
      }
      imageUrl = signed.signedUrl;
    }

    const prompt = [
      "A learner has requested help with a school or university homework question.",
      "Explain the relevant concept and a sensible method, with a worked step or example where helpful.",
      "Do not claim certainty if the image is unreadable. Ask the learner to upload a clearer photo or type missing details.",
      "For higher education, be appropriately technical. Do not fabricate references, authors, DOIs or URLs.",
      "Learner's written question:",
      String(row.question_text || "(The learner supplied an image rather than typed text.)").slice(0, 5000),
      "Give an understandable explanation, not an answer-only response.",
    ].join("\n");

    const generationStartedAt = Date.now();
    let answer: string;
    try {
      answer = await generate(prompt, imageUrl);
      await recordAiProviderEvent(admin, "process-homework-fallbacks", "homework_help_fallback", generationStartedAt, {
        provider: "Cloudflare Workers AI",
        model: MODEL,
        fallbackUsed: false,
      });
    } catch (error) {
      await recordAiProviderEvent(admin, "process-homework-fallbacks", "homework_help_fallback", generationStartedAt, {
        provider: "Cloudflare Workers AI",
        model: MODEL,
        fallbackUsed: false,
      }, error);
      throw error;
    }

    const finishedAt = new Date().toISOString();
    const { data: saved, error: saveError } = await admin.from("homework_help_requests")
      .update({
        status: "mia_replied",
        mia_response: answer,
        mia_replied_at: finishedAt,
        last_fallback_error: null,
        updated_at: finishedAt,
      })
      .eq("id", row.id)
      .eq("status", "mia_generating")
      .select("id")
      .maybeSingle();

    if (saveError) throw new Error("MIΛ's explanation could not be delivered to the learner.");

    if (!saved?.id) {
      await admin.from("monitor_platform_job_runs").update({
        status: "skipped",
        finished_at: finishedAt,
        duration_ms: Math.min(300000, Date.now() - startedAt),
        details: { reason: "The request was changed before the response could be delivered." },
      }).eq("id", runId);
      return;
    }

    const { error: runError } = await admin.from("monitor_platform_job_runs").update({
      status: "succeeded",
      finished_at: finishedAt,
      duration_ms: Math.min(300000, Date.now() - startedAt),
      items_processed: 1,
      items_failed: 0,
      error_code: null,
      error_detail: null,
    }).eq("id", runId);
    if (runError) console.error("[StudySpace worker] Run history could not be completed.");
  } catch (error) {
    const message = (error instanceof Error ? error.message : "AI fallback failed.").slice(0, 350);
    const attempts = Number(row.fallback_attempts || 1);
    const terminal = attempts >= 5;
    const retryMinutes = Math.min(30, 2 ** Math.max(0, attempts - 1) * 2);
    const finishedAt = new Date().toISOString();

    const { error: requestUpdateError } = await admin.from("homework_help_requests")
      .update({
        status: terminal ? "mia_failed" : "waiting_for_teacher",
        fallback_due_at: terminal ? undefined : new Date(Date.now() + retryMinutes * 60_000).toISOString(),
        last_fallback_error: message,
        updated_at: finishedAt,
      })
      .eq("id", row.id)
      .eq("status", "mia_generating");

    const code = errorCode(error);
    const { error: runError } = await admin.from("monitor_platform_job_runs").update({
      status: terminal ? "failed" : "retry_wait",
      finished_at: finishedAt,
      duration_ms: Math.min(300000, Date.now() - startedAt),
      items_failed: 1,
      error_code: requestUpdateError ? "persistence_failed" : code,
      error_detail: requestUpdateError ? "The failed work item could not be returned to the retry queue." : message,
      details: { retry_in_minutes: terminal ? null : retryMinutes, terminal },
    }).eq("id", runId);

    if (terminal) {
      await admin.from("monitor_platform_reliability_events").insert({
        event_key: "homework-terminal-failure:" + row.id,
        job_key: JOB_KEY,
        event_type: "work_item_terminal_failure",
        severity: "high",
        status: "open",
        title: "A homework fallback reached its retry limit",
        detail: "A homework request reached the maximum of five processing attempts. The learner can still receive teacher support.",
        source: "process-homework-fallbacks",
        occurred_at: finishedAt,
        details: { error_code: code, attempts },
      }).then(({ error: eventError }: { error: unknown }) => {
        if (eventError) console.error("[StudySpace worker] Terminal failure event could not be stored.");
      });
    }
    if (runError) console.error("[StudySpace worker] Failed run history could not be completed.");
    if (requestUpdateError) console.error("[StudySpace worker] Failed request could not be returned to the retry queue.");
  }
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return json(405, { error: "Method not allowed." });

  const cronToken = request.headers.get("x-studyspace-cron-token") || "";
  if (cronToken.length < 48) return json(401, { error: "Scheduled worker authentication required." });

  const url = Deno.env.get("SUPABASE_URL") || "";
  const secret = serviceKey();
  if (!url || !secret) return json(503, { error: "Scheduled homework service configuration is incomplete." });

  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const { data: valid, error: tokenError } = await admin.rpc("verify_studyspace_homework_cron_token", { p_token: cronToken });
  if (tokenError || valid !== true) return json(401, { error: "Scheduled worker authentication failed." });

  // Do not run overlapping AI generations. A stale lease is reclaimed by the atomic RPC.
  const activeAfter = new Date(Date.now() - 3 * 60_000).toISOString();
  const { data: active, error: activeError } = await admin.from("homework_help_requests")
    .select("id")
    .eq("status", "mia_generating")
    .gt("updated_at", activeAfter)
    .limit(1);
  if (activeError) return json(503, { error: "The homework worker lease could not be checked." });
  if (active?.length) return json(200, { success: true, busy: true, claimed: 0 });

  const { data: claimedData, error: claimError } = await admin.rpc("claim_next_studyspace_homework_fallback");
  if (claimError) return json(503, { error: "A due homework request could not be claimed safely." });
  const row = Array.isArray(claimedData) ? claimedData[0] : claimedData;
  if (!row?.id) return json(200, { success: true, idle: true, claimed: 0 });

  const startedAt = Date.now();
  const { data: run, error: runError } = await admin.from("monitor_platform_job_runs")
    .insert({
      job_key: JOB_KEY,
      status: "running",
      attempt: Number(row.fallback_attempts || 1),
      items_claimed: 1,
      details: { work_item: "homework_help_request" },
    })
    .select("id")
    .single();

  if (runError || !run?.id) {
    const exhausted = Number(row.fallback_attempts || 1) >= 5;
    const finishedAt = new Date().toISOString();
    const fallbackDueAt = new Date(Date.now() + 60_000).toISOString();
    await admin.from("homework_help_requests")
      .update({
        status: exhausted ? "mia_failed" : "waiting_for_teacher",
        fallback_due_at: exhausted ? undefined : fallbackDueAt,
        last_fallback_error: "The worker could not persist its run record. " + (exhausted ? "The retry limit has been reached; teacher support remains available." : "The request has been returned to the retry queue."),
        updated_at: finishedAt,
      })
      .eq("id", row.id)
      .eq("status", "mia_generating");
    if (exhausted) {
      await admin.from("monitor_platform_reliability_events").upsert({
        event_key: "homework-run-ledger-failure:" + row.id,
        job_key: JOB_KEY,
        event_type: "work_item_terminal_failure",
        severity: "high",
        status: "open",
        title: "A homework request reached its retry limit before run history could be recorded",
        detail: "The learner's request has been moved to teacher support because the worker could not persist a run record.",
        source: "process-homework-fallbacks",
        occurred_at: finishedAt,
        details: { error_code: "run_history_persistence_failed", attempts: Number(row.fallback_attempts || 1) },
      }, { onConflict: "event_key", ignoreDuplicates: true });
    }
    return json(503, { error: "The worker could not persist its run record." });
  }

  const task = processClaimed(admin, row as HomeworkRequest, run.id, startedAt);
  EdgeRuntime.waitUntil(task);
  return json(202, { success: true, accepted: true, claimed: 1, runId: run.id });
});
