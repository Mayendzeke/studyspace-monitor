import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const EMIS_SOURCE_URL = "https://www.emis.co.sz/wp-content/uploads/2025/04/SCHOOLS-LIST-2024.pdf";
const MAX_PDF_BYTES = 8 * 1024 * 1024;

function namedKey(variable: string): string {
  const raw = Deno.env.get(variable) ?? "";
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed?.default === "string" ? parsed.default : "";
  } catch {
    return raw;
  }
}

function publishableKey(): string {
  return namedKey("SUPABASE_PUBLISHABLE_KEYS") || Deno.env.get("SUPABASE_ANON_KEY") || "";
}

function serviceKey(): string {
  return namedKey("SUPABASE_SECRET_KEYS") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
}

function responseHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  };
}

function json(status: number, body: Record<string, unknown>, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers });
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)));
  }
  return btoa(binary);
}

Deno.serve(async (request: Request) => {
  const allowedOrigin = (Deno.env.get("APP_ORIGIN") ?? "").trim().replace(/\/$/, "");
  const requestOrigin = (request.headers.get("Origin") ?? "").trim().replace(/\/$/, "");
  const headers = responseHeaders(requestOrigin || allowedOrigin || "null");

  if (request.method === "OPTIONS") {
    if (!allowedOrigin || requestOrigin !== allowedOrigin) return json(403, { error: "This StudySpace origin is not allowed." }, headers);
    return new Response(null, { status: 204, headers });
  }
  if (request.method !== "POST") return json(405, { error: "Method not allowed." }, headers);
  if (!allowedOrigin || requestOrigin !== allowedOrigin) return json(403, { error: "This StudySpace origin is not allowed." }, headers);

  const authorization = request.headers.get("Authorization") ?? "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? "";
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const anon = publishableKey();
  const service = serviceKey();
  if (!token || !url || !anon || !service) {
    return json(500, { error: "The secure school-directory import service is not configured." }, headers);
  }

  const caller = createClient(url, anon, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data: auth, error: authError } = await caller.auth.getUser(token);
  if (authError || !auth.user) return json(401, { error: "Administrator sign-in is required." }, headers);

  const { data: assurance, error: assuranceError } = await caller.auth.mfa.getAuthenticatorAssuranceLevel(token);
  if (assuranceError || assurance.currentLevel !== "aal2") {
    return json(403, { error: "Complete administrator multi-factor authentication before importing the national school directory." }, headers);
  }

  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { data: actor, error: actorError } = await admin.from("profiles")
    .select("role,account_status")
    .eq("id", auth.user.id)
    .single();
  if (actorError || actor?.role !== "admin" || actor?.account_status !== "active") {
    return json(403, { error: "Active administrator access is required." }, headers);
  }

  try {
    const source = await fetch(EMIS_SOURCE_URL, {
      method: "GET",
      headers: { Accept: "application/pdf" },
      redirect: "follow",
      signal: AbortSignal.timeout(30000),
    });
    if (!source.ok) {
      return json(502, { error: "The Ministry EMIS PDF source returned HTTP " + source.status + ". Use the manual PDF import option if the source is temporarily unavailable." }, headers);
    }
    const contentType = (source.headers.get("content-type") ?? "").toLowerCase();
    const declaredSize = Number(source.headers.get("content-length") ?? "0");
    if (declaredSize > MAX_PDF_BYTES) {
      return json(413, { error: "The Ministry PDF is larger than the secure import limit." }, headers);
    }
    const bytes = new Uint8Array(await source.arrayBuffer());
    if (!bytes.length || bytes.byteLength > MAX_PDF_BYTES) {
      return json(413, { error: "The Ministry PDF is empty or larger than the secure import limit." }, headers);
    }
    if (!(contentType.includes("pdf") || (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46))) {
      return json(502, { error: "The Ministry source did not return a valid PDF file." }, headers);
    }

    return json(200, {
      success: true,
      sourceUrl: EMIS_SOURCE_URL,
      fileName: "Eswatini_Schools_List_2023-2024.pdf",
      contentType: "application/pdf",
      sizeBytes: bytes.byteLength,
      base64: toBase64(bytes),
    }, headers);
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError"
      ? "The Ministry PDF source timed out. Try again or use the manual PDF import option."
      : "The Ministry PDF could not be fetched. Try again or use the manual PDF import option.";
    console.error("EMIS directory fetch failed:", error instanceof Error ? error.message : "Unknown failure");
    return json(502, { error: message }, headers);
  }
});
