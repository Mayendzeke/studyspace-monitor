import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const PROJECT_REF = "tibcoottzstnqkfpwabk";
const APP_ORIGIN = Deno.env.get("APP_ORIGIN") ?? "https://mayendzeke.github.io";
const CALLBACK_URL = Deno.env.get("GOOGLE_DRIVE_CALLBACK_URL") ??
  `https://${PROJECT_REF}.supabase.co/functions/v1/google-drive-vault`;
const CLIENT_ID = Deno.env.get("GOOGLE_DRIVE_CLIENT_ID") ?? "";
const CLIENT_SECRET = Deno.env.get("GOOGLE_DRIVE_CLIENT_SECRET") ?? "";
const TOKEN_SECRET_NAME = "studyspace_google_drive_refresh_token";
const SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/drive.file",
];
const headers = {
  "Access-Control-Allow-Origin": APP_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
  "Vary": "Origin",
};
const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers });

function namedKey(variable: string): string {
  const raw = Deno.env.get(variable) ?? "";
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed?.default === "string" ? parsed.default : raw;
  } catch { return raw; }
}
function publishableKey() {
  return namedKey("SUPABASE_PUBLISHABLE_KEYS") || Deno.env.get("SUPABASE_ANON_KEY") || "";
}
function serviceKey() {
  return namedKey("SUPABASE_SECRET_KEYS") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
}
function requiredEnv() {
  if (!CLIENT_ID || !CLIENT_SECRET || !CALLBACK_URL || !Deno.env.get("SUPABASE_URL") ||
      !publishableKey() || !serviceKey()) {
    throw new Error("Google Drive connection is not configured on the server.");
  }
}
function adminClient() {
  return createClient(Deno.env.get("SUPABASE_URL")!, serviceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
async function authenticateFounder(request: Request) {
  const authorization = request.headers.get("Authorization") ?? "";
  const token = authorization.match(/^Bearer\\s+(.+)$/i)?.[1]?.trim() ?? "";
  if (!token) throw new Response(JSON.stringify({ error: "Sign in is required." }), { status: 401, headers });
  const caller = createClient(Deno.env.get("SUPABASE_URL")!, publishableKey(), {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: auth, error: authError } = await caller.auth.getUser(token);
  if (authError || !auth.user) throw new Response(JSON.stringify({ error: "Your Monitor session is invalid." }), { status: 401, headers });
  const { data: assurance, error: assuranceError } = await caller.auth.mfa.getAuthenticatorAssuranceLevel(token);
  if (assuranceError || assurance.currentLevel !== "aal2") {
    throw new Response(JSON.stringify({ error: "Complete authenticator verification before connecting storage." }), { status: 403, headers });
  }
  const { data: founder, error: founderError } = await caller.rpc("main_is_founder");
  if (founderError || founder !== true) {
    throw new Response(JSON.stringify({ error: "Only the active Founder can connect the Study Space storage account." }), { status: 403, headers });
  }
  return { userId: auth.user.id, admin: adminClient() };
}
async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function sha256Base64Url(value: string) {\n  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));\n  const bytes = new Uint8Array(digest);\n  let binary = "";\n  for (const byte of bytes) binary += String.fromCharCode(byte);\n  return btoa(binary).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/g, "");\n}\nfunction randomState() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function storeVaultSecret(admin: any, value: string) {
  const { error } = await admin.rpc("monitor_store_integration_secret", {
    p_name: TOKEN_SECRET_NAME,
    p_secret: value,
    p_description: "Study Space dedicated Google Drive OAuth refresh token",
  });
  if (error) throw new Error("Google Drive refresh token could not be stored in Supabase Vault.");
}
async function readVaultSecret(admin: any) {
  const { data, error } = await admin.rpc("monitor_get_integration_secret", { p_name: TOKEN_SECRET_NAME });
  if (error) throw new Error("Google Drive connection credential could not be read from Supabase Vault.");
  return typeof data === "string" ? data : "";
}
async function startConnection(request: Request) {
  requiredEnv();
  const ctx = await authenticateFounder(request);
  const state = randomState();
  const stateHash = await sha256(state);
  const { error } = await ctx.admin.from("studyspace_storage_oauth_states").insert({
    state_hash: stateHash,
    created_by: ctx.userId,
    expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
  });
  if (error) throw new Error("A secure Google authorization session could not be created.");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", CLIENT_ID);
  url.searchParams.set("redirect_uri", CALLBACK_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", SCOPES.join(" "));
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent select_account");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("state", state);\n  url.searchParams.set("code_challenge", codeChallenge);\n  url.searchParams.set("code_challenge_method", "S256");
  return json(200, { success: true, authorizationUrl: url.toString(), expiresInSeconds: 600 });
}
async function handleCallback(url: URL) {
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const providerError = url.searchParams.get("error");
  if (providerError) return new Response("Google authorization was not completed. Return to Study Space Monitor and try again.", { status: 400, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
  if (!code || !state || state.length > 256) return new Response("The Google authorization response is incomplete. Return to Monitor and try again.", { status: 400, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
  try { requiredEnv(); } catch {
    return new Response("Google Drive connection is not configured yet. Return to Monitor.", { status: 503, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
  }
  const admin = adminClient();
  const stateHash = await sha256(state);
  const { data: pending, error: stateError } = await admin
    .from("studyspace_storage_oauth_states")
    .update({ consumed_at: new Date().toISOString() })
    .eq("state_hash", stateHash)
    .is("consumed_at", null)
    .gt("expires_at", new Date().toISOString())
    .select("created_by,code_verifier")
    .maybeSingle();
  if (stateError || !pending?.created_by) {
    return new Response("This Google authorization session has expired or was already used. Return to Monitor and reconnect.", { status: 400, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
  }

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      code,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      redirect_uri: CALLBACK_URL,
      grant_type: "authorization_code",\n      code_verifier: pending.code_verifier,
    }),
    signal: AbortSignal.timeout(15000),
  });
  const tokens = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok || typeof tokens.access_token !== "string" || typeof tokens.refresh_token !== "string") {
    return new Response("Google did not return the required offline authorization. Reconnect and approve the requested permissions.", { status: 502, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
  }

  const identityResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: "Bearer " + tokens.access_token, Accept: "application/json" },
    signal: AbortSignal.timeout(12000),
  });
  const identity = await identityResponse.json().catch(() => ({}));
  if (!identityResponse.ok || typeof identity.email !== "string" || identity.email_verified !== true) {
    return new Response("Google account identity could not be verified. Reconnect and try again.", { status: 502, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
  }

  await storeVaultSecret(admin, tokens.refresh_token);
  const { error: upsertError } = await admin.from("studyspace_storage_connections").upsert({
    provider: "google_drive",
    account_email: identity.email,
    provider_subject: typeof identity.sub === "string" ? identity.sub : null,
    granted_scopes: typeof tokens.scope === "string" ? tokens.scope.split(" ") : SCOPES,
    connection_status: "connected",
    token_expires_at: new Date(Date.now() + Number(tokens.expires_in ?? 3600) * 1000).toISOString(),
    connected_by: pending.created_by,
    connected_at: new Date().toISOString(),
    last_health_check_at: new Date().toISOString(),
    last_error_code: null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "provider" });
  if (upsertError) {
    return new Response("Google authorization succeeded, but Study Space could not save the connection status. Contact the Monitor administrator before retrying.", { status: 500, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
  }
  return new Response(
    `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Study Space storage connected</title></head><body style="font:16px system-ui;max-width:640px;margin:12vh auto;padding:24px;color:#142033"><h1>Google Drive connected</h1><p>The dedicated Study Space storage account (${identity.email.replace(/[&<>"]/g, "")}) has been authorised.</p><p>Return to Study Space Monitor to run the storage connection check. You can close this tab.</p></body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'" } },
  );
}
async function connectionStatus(request: Request) {
  const ctx = await authenticateFounder(request);
  const { data, error } = await ctx.admin.from("studyspace_storage_connections")
    .select("provider,account_email,granted_scopes,connection_status,token_expires_at,connected_at,last_health_check_at,last_error_code,updated_at")
    .eq("provider", "google_drive").maybeSingle();
  if (error) throw new Error("Google Drive connection status could not be read.");
  return json(200, { success: true, connection: data ?? { provider: "google_drive", connection_status: "disconnected" } });
}
Deno.serve(async (request) => {
  const url = new URL(request.url);
  if (request.method === "GET") {
    try { return await handleCallback(url); }
    catch (error) {
      console.error("[Google Drive vault] OAuth callback failed:", error instanceof Error ? error.message : "unknown");
      return new Response("Google Drive connection could not be completed. Return to Monitor and retry.", { status: 500, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
    }
  }
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json(405, { error: "Method not allowed." });
  if (request.headers.get("Origin") !== APP_ORIGIN) return json(403, { error: "This application origin is not allowed." });
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return json(400, { error: "Invalid request body." });
    const action = String(body.action ?? "status");
    if (action === "connect") return await startConnection(request);
    if (action === "status") return await connectionStatus(request);
    return json(400, { error: "Unsupported action." });
  } catch (error) {
    if (error instanceof Response) return new Response(await error.text(), { status: error.status, headers });
    console.error("[Google Drive vault] Request failed:", error instanceof Error ? error.message : "unknown");
    return json(500, { error: error instanceof Error ? error.message : "Google Drive operation failed." });
  }
});
