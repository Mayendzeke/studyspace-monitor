type ProviderResult = { provider?: string; model?: string; fallbackUsed?: boolean };
export async function recordAiProviderEvent(
  admin: any,
  functionName: string,
  purpose: string,
  startedAt: number,
  generated?: ProviderResult,
  failure?: unknown,
) {
  const message = failure instanceof Error ? failure.message : String(failure ?? "");
  const errorCode = !failure ? null
    : /429|quota|rate limit/i.test(message) ? "rate_limited"
    : /timeout|timed out/i.test(message) ? "timeout"
    : /credential|not configured|permission/i.test(message) ? "configuration_missing"
    : /invalid|malformed|empty|structured output/i.test(message) ? "invalid_output"
    : /HTTP 4\d\d|safety|declined/i.test(message) ? "provider_rejected"
    : "provider_unavailable";
  const { error } = await admin.from("monitor_ai_provider_events").insert({
    function_name: functionName,
    purpose,
    provider: String(generated?.provider ?? "provider-chain").slice(0,80),
    model: String(generated?.model ?? "provider-chain").slice(0,120),
    duration_ms: Math.max(0, Math.min(300000, Date.now() - startedAt)),
    succeeded: !failure,
    fallback_used: generated?.fallbackUsed === true,
    error_code: errorCode,
  });
  if (error) console.error("[StudySpace AI telemetry] Provider event could not be stored.");
}
