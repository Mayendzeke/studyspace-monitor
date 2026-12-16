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
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? "";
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
async function sha256Base64Url(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  const bytes = new Uint8Array(digest);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function randomState() {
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
async function startConnection(request: Request) {
  requiredEnv();
  const ctx = await authenticateFounder(request);
  const state = randomState();
  const codeVerifier = randomState();
  const codeChallenge = await sha256Base64Url(codeVerifier);
  const stateHash = await sha256(state);
  const { error } = await ctx.admin.from("studyspace_storage_oauth_states").insert({
    state_hash: stateHash,
    code_verifier: codeVerifier,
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
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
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
      grant_type: "authorization_code",
      code_verifier: pending.code_verifier,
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

  const grantedScopes = typeof tokens.scope === "string" ? tokens.scope.split(" ").filter(Boolean) : [];
  const driveScopeGranted = grantedScopes.includes("https://www.googleapis.com/auth/drive.file");
  if (!driveScopeGranted) {
    const { error: scopeSaveError } = await admin.from("studyspace_storage_connections").upsert({
      provider: "google_drive",
      account_email: identity.email,
      provider_subject: typeof identity.sub === "string" ? identity.sub : null,
      granted_scopes: grantedScopes,
      connection_status: "reauthorization_required",
      connected_by: pending.created_by,
      connected_at: new Date().toISOString(),
      last_health_check_at: null,
      last_error_code: "DRIVE_FILE_SCOPE_MISSING",
      updated_at: new Date().toISOString(),
    }, { onConflict: "provider" });
    if (scopeSaveError) {
      return new Response("Google did not grant the required Drive file permission, and the connection status could not be saved. Return to Monitor and contact the Founder.", { status: 500, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
    }
    return new Response(
      `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Drive permission required</title></head><body style="font:16px system-ui;max-width:640px;margin:12vh auto;padding:24px;color:#142033"><h1>Drive permission not granted</h1><p>Google authorised the account (${identity.email.replace(/[&<>"]/g, "")}) but did not grant Study Space the required Drive file permission.</p><p>No Drive files have been accessed. Return to Monitor. Check the Google Auth Platform Data Access configuration, then reconnect and approve the Drive file permission.</p></body></html>`,
      { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'" } },
    );
  }

  // Verify that Vault returns the exact credential just issued by Google before
  // marking the account connected. This catches a stale/misrouted secret record.
  await storeVaultSecret(admin, tokens.refresh_token);
  const { data: verifiedRefreshToken, error: vaultReadError } = await admin.rpc(
    "monitor_get_integration_secret",
    { p_name: TOKEN_SECRET_NAME },
  );
  if (vaultReadError || typeof verifiedRefreshToken !== "string" ||
      verifiedRefreshToken !== tokens.refresh_token) {
    console.error("[Google Drive vault] Refresh-token Vault round-trip verification failed.");
    return new Response(
      "Google authorised the account, but secure credential verification failed. The account has not been marked connected. Contact the Monitor administrator before retrying.",
      { status: 500, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } },
    );
  }

  // Validate the stored refresh token immediately. A successful code exchange
  // alone does not prove that the long-lived credential can be refreshed.
  const refreshValidationResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      refresh_token: verifiedRefreshToken,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(15000),
  });
  const refreshValidation = await refreshValidationResponse.json().catch(() => ({}));
  if (!refreshValidationResponse.ok || typeof refreshValidation.access_token !== "string") {
    const providerError = typeof refreshValidation.error === "string"
      ? refreshValidation.error
      : "unknown_error";
    console.error("[Google Drive vault] Newly stored refresh token failed validation:", providerError);
    const message = providerError === "invalid_grant"
      ? "Google issued a refresh credential that it immediately rejected. The account has not been marked connected. Please contact the Monitor administrator; do not keep reconnecting."
      : providerError === "invalid_client"
      ? "Google rejected the OAuth client credentials during refresh validation. The account has not been marked connected. The server OAuth configuration must be checked."
      : "The new Google refresh credential could not be validated. The account has not been marked connected. Please try again later or contact the Monitor administrator.";
    return new Response(message, {
      status: 502,
      headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" },
    });
  }

  const { error: upsertError } = await admin.from("studyspace_storage_connections").upsert({
    provider: "google_drive",
    account_email: identity.email,
    provider_subject: typeof identity.sub === "string" ? identity.sub : null,
    granted_scopes: grantedScopes,
    connection_status: "connected",
    token_expires_at: new Date(Date.now() + Number(tokens.expires_in ?? 3600) * 1000).toISOString(),
    connected_by: pending.created_by,
    connected_at: new Date().toISOString(),
    last_health_check_at: null,
    last_error_code: null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "provider" });
  if (upsertError) {
    return new Response("Google authorization succeeded, but Study Space could not save the connection status. Contact the Monitor administrator before retrying.", { status: 500, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
  }
  return new Response(
    `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Study Space storage authorised</title></head><body style="font:16px system-ui;max-width:640px;margin:12vh auto;padding:24px;color:#142033"><h1>Google Drive authorised</h1><p>The dedicated Study Space storage account (${identity.email.replace(/[&<>"]/g, "")}) has granted the requested Drive file permission.</p><p>Return to Study Space Monitor and run the live connection check. No files have been moved or uploaded.</p></body></html>`,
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

async function checkDriveAccess(request: Request) {
  const ctx = await authenticateFounder(request);
  const { data: connection, error: readError } = await ctx.admin.from("studyspace_storage_connections")
    .select("provider,account_email,granted_scopes,connection_status,token_expires_at,connected_at,last_health_check_at,last_error_code,updated_at")
    .eq("provider", "google_drive").maybeSingle();
  if (readError) throw new Error("Google Drive connection details could not be read.");
  if (!connection || connection.connection_status === "disconnected") {
    return json(200, { success: false, connection: connection ?? { provider: "google_drive", connection_status: "disconnected" }, check: { ok: false, message: "No Google Drive account is connected." } });
  }
  const scopes = Array.isArray(connection.granted_scopes) ? connection.granted_scopes : [];
  const requiredScope = "https://www.googleapis.com/auth/drive.file";
  if (!scopes.includes(requiredScope)) {
    const updated = { connection_status: "reauthorization_required", last_error_code: "DRIVE_FILE_SCOPE_MISSING", updated_at: new Date().toISOString() };
    await ctx.admin.from("studyspace_storage_connections").update(updated).eq("provider", "google_drive");
    return json(200, { success: false, connection: { ...connection, ...updated }, check: { ok: false, message: "Google account is linked, but Google did not grant Drive file access. Reconnect after confirming the drive.file scope is configured in Google Auth Platform → Data Access." } });
  }

  const { data: storedRefreshToken, error: vaultError } = await ctx.admin.rpc("monitor_get_integration_secret", { p_name: TOKEN_SECRET_NAME });
  if (vaultError || typeof storedRefreshToken !== "string" || storedRefreshToken.length < 20) {
    return json(200, { success: false, connection, check: { ok: false, message: "The secure Google refresh credential is unavailable. Reconnect the Google Drive account." } });
  }

  const refreshResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, refresh_token: storedRefreshToken, grant_type: "refresh_token" }),
    signal: AbortSignal.timeout(15000),
  });
  const refreshed = await refreshResponse.json().catch(() => ({}));
  if (!refreshResponse.ok || typeof refreshed.access_token !== "string") {
    const invalidGrant = refreshed.error === "invalid_grant";
    const status = invalidGrant ? "reauthorization_required" : "error";
    const code = invalidGrant ? "GOOGLE_REFRESH_TOKEN_INVALID" : "GOOGLE_TOKEN_REFRESH_FAILED";
    const updated = { connection_status: status, last_error_code: code, updated_at: new Date().toISOString() };
    await ctx.admin.from("studyspace_storage_connections").update(updated).eq("provider", "google_drive");
    return json(200, { success: false, connection: { ...connection, ...updated }, check: { ok: false, message: invalidGrant ? "Google requires you to reconnect this account. Its saved authorization is no longer valid." : "Google could not refresh the Drive access token. Try again; no files were changed." } });
  }

  const driveUrl = new URL("https://www.googleapis.com/drive/v3/files");
  driveUrl.searchParams.set("pageSize", "1");
  driveUrl.searchParams.set("fields", "files(id,name,mimeType)");
  const driveResponse = await fetch(driveUrl, {
    headers: { Authorization: "Bearer " + refreshed.access_token, Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  if (!driveResponse.ok) {
    const invalidPermission = driveResponse.status === 401 || driveResponse.status === 403;
    const status = invalidPermission ? "reauthorization_required" : "error";
    const code = invalidPermission ? "GOOGLE_DRIVE_API_PERMISSION_FAILED" : "GOOGLE_DRIVE_API_UNAVAILABLE";
    const updated = { connection_status: status, last_error_code: code, updated_at: new Date().toISOString() };
    await ctx.admin.from("studyspace_storage_connections").update(updated).eq("provider", "google_drive");
    return json(200, { success: false, connection: { ...connection, ...updated }, check: { ok: false, message: invalidPermission ? "Google Drive rejected the app's file-access permission. Reconnect and approve drive.file." : "Google Drive could not be reached. Try the check again later." } });
  }

  const checkedAt = new Date().toISOString();
  const updated = {
    connection_status: "connected",
    token_expires_at: new Date(Date.now() + Number(refreshed.expires_in ?? 3600) * 1000).toISOString(),
    last_health_check_at: checkedAt,
    last_error_code: null,
    updated_at: checkedAt,
  };
  const { error: updateError } = await ctx.admin.from("studyspace_storage_connections").update(updated).eq("provider", "google_drive");
  if (updateError) throw new Error("Google Drive responded, but the verified connection status could not be saved.");
  return json(200, { success: true, connection: { ...connection, ...updated }, check: { ok: true, message: "Google Drive API access verified. The check listed only files available to Study Space; it did not upload, edit, or delete anything.", checked_at: checkedAt } });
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
    if (action === "check") return await checkDriveAccess(request);
    return json(400, { error: "Unsupported action." });
  } catch (error) {
    if (error instanceof Response) return new Response(await error.text(), { status: error.status, headers });
    console.error("[Google Drive vault] Request failed:", error instanceof Error ? error.message : "unknown");
    return json(500, { error: error instanceof Error ? error.message : "Google Drive operation failed." });
  }
});
