import { safeFileName } from "../_shared/safe-file-name.mjs";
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
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-studyspace-action, x-studyspace-folder-key, x-studyspace-file-name, x-studyspace-file-type",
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

const DRIVE_FOLDERS = [
  { key: "reading_library", name: "Reading Library" },
  { key: "learning_resources", name: "Learning Resources" },
  { key: "approved_media", name: "Approved Media" },
  { key: "encrypted_backups", name: "Encrypted Backups" },
  { key: "monitor_archives", name: "Monitor Archives" },
  { key: "recovery_versions", name: "Recovery and Versions" },
] as const;

async function freshDriveAccessToken(admin: any) {
  const { data: refreshToken, error } = await admin.rpc("monitor_get_integration_secret", { p_name: TOKEN_SECRET_NAME });
  if (error || typeof refreshToken !== "string" || refreshToken.length < 20) {
    throw new Error("The secure Google Drive credential is unavailable. Reconnect the account.");
  }
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, refresh_token: refreshToken, grant_type: "refresh_token" }),
    signal: AbortSignal.timeout(15000),
  });
  const token = await response.json().catch(() => ({}));
  if (!response.ok || typeof token.access_token !== "string") {
    throw new Error(token.error === "invalid_grant" ? "Google requires the Founder to reconnect the storage account." : "Google Drive access token refresh failed.");
  }
  return token.access_token as string;
}

async function driveRequest(accessToken: string, url: URL, init: RequestInit = {}) {
  const response = await fetch(url, {
    ...init,
    headers: { Authorization: "Bearer " + accessToken, Accept: "application/json", ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(20000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const reason = typeof payload?.error?.errors?.[0]?.reason === "string" ? payload.error.errors[0].reason : "";
    throw new Error(reason === "insufficientFilePermissions"
      ? "Google Drive did not grant permission to manage the Study Space folders."
      : "Google Drive folder operation failed (HTTP " + response.status + ").");
  }
  return payload;
}

async function acquireProvisioningLock(admin: any) {
  const token = crypto.randomUUID();
  const now = new Date().toISOString();
  const lock = { operation_key: "google_drive_folder_provisioning", lock_token: token,
    locked_until: new Date(Date.now() + 5 * 60 * 1000).toISOString(), updated_at: now };
  const inserted = await admin.from("studyspace_storage_operation_locks").insert(lock);
  if (!inserted.error) return token;
  const claimed = await admin.from("studyspace_storage_operation_locks")
    .update({ lock_token: token, locked_until: lock.locked_until, updated_at: now })
    .eq("operation_key", lock.operation_key).lt("locked_until", now).select("operation_key").maybeSingle();
  if (claimed.error || !claimed.data) throw new Response(JSON.stringify({ error: "Folder setup is already running. Wait for it to finish, then refresh the status." }), { status: 409, headers });
  return token;
}

async function provisionDriveFolders(request: Request) {
  requiredEnv();
  const ctx = await authenticateFounder(request);
  const { data: connection, error: connectionError } = await ctx.admin.from("studyspace_storage_connections")
    .select("connection_status,granted_scopes").eq("provider", "google_drive").maybeSingle();
  if (connectionError || connection?.connection_status !== "connected" ||
      !Array.isArray(connection.granted_scopes) || !connection.granted_scopes.includes("https://www.googleapis.com/auth/drive.file")) {
    throw new Response(JSON.stringify({ error: "Verify the Google Drive connection before setting up folders." }), { status: 409, headers });
  }

  const lockToken = await acquireProvisioningLock(ctx.admin);
  const startedAt = new Date().toISOString();
  const audit = async (event: string, details: Record<string, unknown>) => {
    const { error } = await ctx.admin.from("studyspace_storage_audit_log").insert({
      actor_user_id: ctx.userId, event, details, created_at: new Date().toISOString(),
    });
    if (error) throw new Error("The storage audit record could not be saved; folder setup has been stopped.");
  };

  try {
    await audit("drive_folder_provisioning_started", { folder_count: DRIVE_FOLDERS.length });
    const accessToken = await freshDriveAccessToken(ctx.admin);
    const provisioned = [];
    for (const folder of DRIVE_FOLDERS) {
      const { data: saved, error: savedError } = await ctx.admin.from("studyspace_storage_folders")
        .select("drive_folder_id,name").eq("folder_key", folder.key).maybeSingle();
      if (savedError) throw new Error("Saved Google Drive folder metadata could not be read.");

      let driveFolder: any = null;
      if (saved?.drive_folder_id) {
        const getUrl = new URL("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(saved.drive_folder_id));
        getUrl.searchParams.set("fields", "id,name,mimeType,trashed");
        try {
          const existing = await driveRequest(accessToken, getUrl);
          if (existing.mimeType === "application/vnd.google-apps.folder" && existing.trashed !== true) driveFolder = existing;
        } catch (error) {
          // Only a confirmed missing Drive object is recoverable. Do not create a
          // replacement folder when Google is returning permission or server errors.
          if (!(error instanceof Error) || !error.message.includes("(HTTP 404)")) throw error;
        }
      }

      if (!driveFolder) {
        const query = new URL("https://www.googleapis.com/drive/v3/files");
        query.searchParams.set("q", "appProperties has { key='studyspace_folder_key' and value='" + folder.key + "' } and trashed=false");
        query.searchParams.set("pageSize", "10");
        query.searchParams.set("fields", "files(id,name,mimeType,appProperties)");
        const found = await driveRequest(accessToken, query);
        driveFolder = (found.files ?? []).find((item: any) => item.mimeType === "application/vnd.google-apps.folder") ?? null;
      }

      if (!driveFolder) {
        const createUrl = new URL("https://www.googleapis.com/drive/v3/files");
        createUrl.searchParams.set("fields", "id,name,mimeType,appProperties");
        driveFolder = await driveRequest(accessToken, createUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: folder.name,
            mimeType: "application/vnd.google-apps.folder",
            appProperties: { studyspace_folder_key: folder.key, studyspace_managed: "true" },
          }),
        });
      }

      if (!driveFolder?.id || driveFolder.mimeType !== "application/vnd.google-apps.folder") {
        throw new Error("Google Drive did not return a valid folder for " + folder.name + ".");
      }
      const { error: saveError } = await ctx.admin.from("studyspace_storage_folders").upsert({
        folder_key: folder.key, name: folder.name, drive_folder_id: driveFolder.id,
        created_by: ctx.userId, updated_at: new Date().toISOString(),
      }, { onConflict: "folder_key" });
      if (saveError) throw new Error("The Drive folder was created or found, but its secure metadata could not be saved. Retry setup; the operation is designed to recover the same folder.");
      provisioned.push({ key: folder.key, name: folder.name, drive_folder_id: driveFolder.id });
      await audit("drive_folder_provisioned", { folder_key: folder.key, drive_folder_id: driveFolder.id, name: folder.name });
    }
    await audit("drive_folder_provisioning_completed", { folder_count: provisioned.length, started_at: startedAt });
    return json(200, { success: true, folders: provisioned, message: "All six Study Space Drive folders are ready. No existing files were moved, uploaded, shared or deleted." });
  } catch (error) {
    await ctx.admin.from("studyspace_storage_audit_log").insert({
      actor_user_id: ctx.userId, event: "drive_folder_provisioning_failed",
      details: { message: error instanceof Error ? error.message : "Unknown error" },
    });
    throw error;
  } finally {
    await ctx.admin.from("studyspace_storage_operation_locks")
      .update({ lock_token: null, locked_until: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("operation_key", "google_drive_folder_provisioning").eq("lock_token", lockToken);
  }
}

async function listDriveFolders(request: Request) {
  const ctx = await authenticateFounder(request);
  const { data, error } = await ctx.admin.from("studyspace_storage_folders")
    .select("folder_key,name,drive_folder_id,created_at,updated_at").order("folder_key");
  if (error) throw new Error("Google Drive folder status could not be loaded.");
  return json(200, { success: true, folders: data ?? [] });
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

const UPLOAD_FOLDERS = new Set(["reading_library", "learning_resources", "approved_media", "monitor_archives"]);
const ALLOWED_FILE_TYPES = new Set(["application/pdf","text/plain","image/jpeg","image/png","image/webp",]);
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

async function readBoundedBody(response: Response | Request, maxBytes = MAX_UPLOAD_BYTES): Promise<ArrayBuffer> {
  const declared = Number(response.headers.get("Content-Length") ?? "0");
  if (declared > maxBytes) throw new Error("The Drive file exceeds the allowed size limit.");
  if (!response.body) throw new Error("Google Drive returned an empty file stream.");
  const reader = response.body.getReader(), chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { await reader.cancel(); throw new Error("The Drive file exceeds the allowed size limit."); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const result = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength; }
  return result.buffer;
}
function detectVerifiedMime(bytes: Uint8Array): string | null {
  if (bytes.length >= 5 && new TextDecoder().decode(bytes.slice(0,5)) === "%PDF-") return "application/pdf";
  if (bytes.length >= 3 && bytes[0]===0xff && bytes[1]===0xd8 && bytes[2]===0xff) return "image/jpeg";
  if (bytes.length >= 8 && [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)) return "image/png";
  if (bytes.length >= 12 && new TextDecoder().decode(bytes.slice(0,4))==="RIFF" && new TextDecoder().decode(bytes.slice(8,12))==="WEBP") return "image/webp";
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (!text.includes("\0") && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)) return "text/plain";
  } catch { /* not UTF-8 text */ }
  return null;
}

async function auditStorage(admin: any, actor: string, event: string, details: Record<string, unknown>) {
  const { error } = await admin.from("studyspace_storage_audit_log").insert({ actor_user_id: actor, event, details, created_at: new Date().toISOString() });
  if (error) throw new Error("The required storage audit record could not be saved; the operation was stopped.");
}
async function driveApi(accessToken: string, url: URL, init: RequestInit = {}) {
  const response = await fetch(url, { ...init, headers: { Authorization: "Bearer " + accessToken, Accept: "application/json", ...(init.headers ?? {}) }, signal: AbortSignal.timeout(25000) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error("Google Drive file operation failed (HTTP " + response.status + ").");
  return payload;
}
async function uploadFileRequest(request: Request) {
  requiredEnv();
  const ctx = await authenticateFounder(request);
  let fileName = "";
  try { fileName = decodeURIComponent(request.headers.get("x-studyspace-file-name") ?? ""); } catch { return json(400,{error:"The file name is invalid."}); }
  fileName = safeFileName(fileName);
  const folderKey = request.headers.get("x-studyspace-folder-key") ?? "";
  const mimeType = request.headers.get("x-studyspace-file-type") ?? "";
  if (!UPLOAD_FOLDERS.has(folderKey) || !fileName || !ALLOWED_FILE_TYPES.has(mimeType)) return json(400,{error:"Choose an approved folder and a supported file type."});
  const bytes = await readBoundedBody(request);
  if (bytes.byteLength < 1 || bytes.byteLength > MAX_UPLOAD_BYTES) return json(400,{error:"Choose a file between 1 byte and 25 MB."});
  if (detectVerifiedMime(new Uint8Array(bytes)) !== mimeType) return json(400,{error:"The file content does not match the selected file type."});
  const {data:connection,error:connectionError}=await ctx.admin.from("studyspace_storage_connections").select("connection_status,granted_scopes").eq("provider","google_drive").maybeSingle();
  if(connectionError || connection?.connection_status!=="connected" || !Array.isArray(connection.granted_scopes) || !connection.granted_scopes.includes("https://www.googleapis.com/auth/drive.file")) return json(409,{error:"Verify the Google Drive connection before uploading."});
  const {data:folder,error:folderError}=await ctx.admin.from("studyspace_storage_folders").select("drive_folder_id").eq("folder_key",folderKey).maybeSingle();
  if(folderError || !folder?.drive_folder_id) return json(409,{error:"The selected approved folder is not registered."});
  const operationId=crypto.randomUUID();
  const {error:insertError}=await ctx.admin.from("studyspace_storage_upload_operations").insert({id:operationId,folder_key:folderKey,file_name:fileName,mime_type:mimeType,expected_size:bytes.byteLength,actor_user_id:ctx.userId,status:"pending",expires_at:new Date(Date.now()+30*60*1000).toISOString()});
  if(insertError) throw new Error("The upload operation could not be registered.");
  let driveUploadCompleted=false;
  try {
    await auditStorage(ctx.admin,ctx.userId,"drive_file_upload_started",{operation_id:operationId,folder_key:folderKey,file_name:fileName,mime_type:mimeType,file_size:bytes.byteLength});
    const accessToken=await freshDriveAccessToken(ctx.admin), url=new URL("https://www.googleapis.com/upload/drive/v3/files");
    url.searchParams.set("uploadType","resumable");url.searchParams.set("fields","id,name,mimeType,size,parents,appProperties");
    const session=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+accessToken,"Content-Type":"application/json; charset=UTF-8","X-Upload-Content-Type":mimeType,"X-Upload-Content-Length":String(bytes.byteLength)},body:JSON.stringify({name:fileName,mimeType,parents:[folder.drive_folder_id],appProperties:{studyspace_upload_operation:operationId,studyspace_managed:"true"}}),signal:AbortSignal.timeout(20000)});
    const uploadUrl=session.headers.get("Location");
    if(!session.ok || !uploadUrl || !uploadUrl.startsWith("https://www.googleapis.com/upload/drive/")) throw new Error("Google Drive could not start a secure upload session.");
    const uploaded=await fetch(uploadUrl,{method:"PUT",headers:{"Content-Type":mimeType},body:bytes,signal:AbortSignal.timeout(90000)});
    if(!uploaded.ok) throw new Error("Google Drive did not complete the file upload (HTTP "+uploaded.status+").");
    driveUploadCompleted=true;
    const finalizeHeaders=new Headers(request.headers);
    // The incoming Content-Length describes the binary upload, not this internal JSON request.
    finalizeHeaders.delete("Content-Length");
    finalizeHeaders.delete("Content-Encoding");
    finalizeHeaders.set("Content-Type","application/json");
    const finalizeBody={operation_id:operationId};
    const finalizeRequest=new Request(request.url,{method:"POST",headers:finalizeHeaders,body:JSON.stringify(finalizeBody)});
    const finalized=await finalizeFileUpload(finalizeRequest,finalizeBody);
    if(!finalized.ok) return finalized;
    return finalized;
  } catch(error) {
    if(!driveUploadCompleted) await ctx.admin.from("studyspace_storage_upload_operations").update({status:"failed"}).eq("id",operationId);
    await auditStorage(ctx.admin,ctx.userId,"drive_file_upload_failed",{operation_id:operationId,drive_upload_completed:driveUploadCompleted});
    throw error;
  }
}
async function finalizeFileUpload(request: Request, body: Record<string, unknown>) {
  requiredEnv();
  const ctx=await authenticateFounder(request);
  const operationId=typeof body?.operation_id==="string" && /^[0-9a-f-]{36}$/i.test(body.operation_id)?body.operation_id:"";
  if(!operationId) return json(400,{error:"A valid upload operation is required."});
  const {data:op,error:opError}=await ctx.admin.from("studyspace_storage_upload_operations").select("id,folder_key,file_name,mime_type,expected_size,actor_user_id,status,expires_at").eq("id",operationId).eq("actor_user_id",ctx.userId).maybeSingle();
  if(opError || !op) return json(404,{error:"The upload operation was not found."});
  if(op.status==="ready") { const {data:existing}=await ctx.admin.from("studyspace_storage_files").select("id,file_name,file_size,sha256_hex,folder_key").eq("upload_operation_id",operationId).maybeSingle(); if(existing) return json(200,{success:true,file:existing,already_finalized:true}); }
  if(op.status!=="pending" || new Date(op.expires_at).getTime()<Date.now()) return json(409,{error:"This upload operation has expired or is no longer pending."});
  await auditStorage(ctx.admin,ctx.userId,"drive_file_upload_verification_started",{operation_id:operationId,folder_key:op.folder_key});
  const {data:folder,error:folderError}=await ctx.admin.from("studyspace_storage_folders").select("drive_folder_id").eq("folder_key",op.folder_key).maybeSingle();
  if(folderError || !folder?.drive_folder_id) return json(409,{error:"The approved destination folder is unavailable."});
  const accessToken=await freshDriveAccessToken(ctx.admin), search=new URL("https://www.googleapis.com/drive/v3/files");
  search.searchParams.set("q","appProperties has { key='studyspace_upload_operation' and value='"+operationId+"' } and trashed=false"); search.searchParams.set("pageSize","10"); search.searchParams.set("fields","files(id,name,mimeType,size,parents,appProperties)");
  const found=await driveApi(accessToken,search), matches=Array.isArray(found.files)?found.files:[];
  if(matches.length!==1) return json(409,{error:matches.length===0?"Google Drive has not completed this upload yet. Try finalizing again shortly.":"The upload marker is not unique. The file has not been registered."});
  const df=matches[0];
  if(!df.id || df.name!==op.file_name || df.mimeType!==op.mime_type || Number(df.size)!==Number(op.expected_size) || !Array.isArray(df.parents) || !df.parents.includes(folder.drive_folder_id)) {
    await auditStorage(ctx.admin,ctx.userId,"drive_file_upload_validation_failed",{operation_id:operationId});
    return json(409,{error:"The uploaded file does not match its registered name, type, size, or destination. It has not been made available for download."});
  }
  const contentUrl=new URL("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(df.id)); contentUrl.searchParams.set("alt","media");
  const contentResponse=await fetch(contentUrl,{headers:{Authorization:"Bearer "+accessToken},signal:AbortSignal.timeout(60000)});
  if(!contentResponse.ok) throw new Error("The uploaded file could not be retrieved for integrity verification.");
  const bytes=await readBoundedBody(contentResponse);
  if(bytes.byteLength!==Number(op.expected_size)) return json(409,{error:"The uploaded file size failed integrity verification."});
  const detectedMime=detectVerifiedMime(new Uint8Array(bytes));
  if(detectedMime!==op.mime_type) return json(409,{error:"The file content does not match the selected file type. It has not been registered."});
  const digest=await crypto.subtle.digest("SHA-256",bytes), hash=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
  const fileRecord={upload_operation_id:operationId,folder_key:op.folder_key,drive_file_id:df.id,file_name:op.file_name,mime_type:op.mime_type,file_size:bytes.byteLength,sha256_hex:hash,integrity_status:"verified",uploaded_by:ctx.userId};
  let {data:saved,error:saveError}=await ctx.admin.from("studyspace_storage_files").insert(fileRecord).select("id,file_name,file_size,sha256_hex,folder_key,drive_file_id,upload_operation_id").single();
  if(saveError) {
    // A retry after a partial finalization must reuse only the exact same verified record.
    const {data:existing,error:existingError}=await ctx.admin.from("studyspace_storage_files").select("id,file_name,mime_type,file_size,sha256_hex,folder_key,drive_file_id,upload_operation_id,integrity_status").eq("upload_operation_id",operationId).maybeSingle();
    if(existingError || !existing || existing.drive_file_id!==df.id || existing.file_name!==op.file_name || existing.mime_type!==op.mime_type || Number(existing.file_size)!==bytes.byteLength || existing.sha256_hex!==hash || existing.folder_key!==op.folder_key || existing.integrity_status!=="verified") {
      throw new Error("Integrity was checked, but the verified file could not be registered safely.");
    }
    saved=existing;
  }
  if(!saved) throw new Error("The verified file record could not be confirmed.");
  const {data:updated,error:updateError}=await ctx.admin.from("studyspace_storage_upload_operations").update({status:"ready",finalized_at:new Date().toISOString()}).eq("id",operationId).eq("status","pending").select("id").maybeSingle();
  let operationReady=!updateError && Boolean(updated);
  if(!operationReady) {
    const {data:current,error:currentError}=await ctx.admin.from("studyspace_storage_upload_operations").select("status").eq("id",operationId).maybeSingle();
    operationReady=!currentError && current?.status==="ready";
  }
  if(!operationReady) {
    // Never expose a verified file if its upload operation did not reach the ready state.
    await ctx.admin.from("studyspace_storage_files").update({integrity_status:"failed"}).eq("upload_operation_id",operationId);
    throw new Error("The verified file status could not be finalized. The file has been blocked from download.");
  }
  await auditStorage(ctx.admin,ctx.userId,"drive_file_upload_completed",{operation_id:operationId,file_id:saved.id,folder_key:op.folder_key,file_size:bytes.byteLength,sha256:hash});
  return json(200,{success:true,file:{id:saved.id,file_name:saved.file_name,file_size:saved.file_size,sha256_hex:saved.sha256_hex,folder_key:saved.folder_key}});
}
async function listRegisteredFiles(request: Request) {
  const ctx=await authenticateFounder(request);
  const {data,error}=await ctx.admin.from("studyspace_storage_files").select("id,folder_key,file_name,mime_type,file_size,sha256_hex,uploaded_at,integrity_status").eq("integrity_status","verified").order("uploaded_at",{ascending:false}).limit(100);
  if(error) throw new Error("The verified file register could not be loaded.");
  return json(200,{success:true,files:data??[]});
}
async function downloadRegisteredFile(request: Request, body: Record<string, unknown>) {
  requiredEnv();
  const ctx=await authenticateFounder(request);
  const rawFileId=typeof body?.file_id==="string"?body.file_id.trim():"";
  const fileId=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawFileId)?rawFileId:"";
  if(!fileId) {
    console.warn("[Google Drive vault] Download request rejected: invalid file identifier.", {
      received_type: typeof body?.file_id,
      received_length: typeof body?.file_id==="string"?body.file_id.length:null,
    });
    return json(400,{error:"The selected file identifier is invalid. Refresh the verified file register and try again."});
  }
  const {data:file,error}=await ctx.admin.from("studyspace_storage_files").select("id,folder_key,drive_file_id,file_name,mime_type,file_size,sha256_hex,integrity_status").eq("id",fileId).eq("integrity_status","verified").maybeSingle();
  if(error || !file) return json(404,{error:"This file is not registered as verified."});
  await auditStorage(ctx.admin,ctx.userId,"drive_file_download_started",{file_id:file.id,file_size:file.file_size});
  const {data:folder}=await ctx.admin.from("studyspace_storage_folders").select("drive_folder_id").eq("folder_key",file.folder_key).maybeSingle();
  if(!folder?.drive_folder_id) return json(409,{error:"The registered destination folder is unavailable."});
  const accessToken=await freshDriveAccessToken(ctx.admin), metadataUrl=new URL("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(file.drive_file_id));
  metadataUrl.searchParams.set("fields","id,name,mimeType,size,parents,trashed");
  const metadata=await driveApi(accessToken,metadataUrl);
  if(metadata.trashed===true || metadata.name!==file.file_name || metadata.mimeType!==file.mime_type || Number(metadata.size)!==Number(file.file_size) || !Array.isArray(metadata.parents) || !metadata.parents.includes(folder.drive_folder_id)) {
    await ctx.admin.from("studyspace_storage_files").update({integrity_status:"failed"}).eq("id",file.id);
    await auditStorage(ctx.admin,ctx.userId,"drive_file_download_integrity_failed",{file_id:file.id});
    return json(409,{error:"The Drive file no longer matches its verified register entry. Download has been blocked."});
  }
  const contentUrl=new URL("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(file.drive_file_id)); contentUrl.searchParams.set("alt","media");
  const response=await fetch(contentUrl,{headers:{Authorization:"Bearer "+accessToken},signal:AbortSignal.timeout(60000)});
  if(!response.ok) throw new Error("Google Drive could not provide the registered file.");
  const bytes=await readBoundedBody(response), digest=await crypto.subtle.digest("SHA-256",bytes), hash=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
  if(bytes.byteLength!==Number(file.file_size) || hash!==file.sha256_hex || detectVerifiedMime(new Uint8Array(bytes))!==file.mime_type) {
    await ctx.admin.from("studyspace_storage_files").update({integrity_status:"failed"}).eq("id",file.id);
    await auditStorage(ctx.admin,ctx.userId,"drive_file_download_integrity_failed",{file_id:file.id});
    return json(409,{error:"The file failed its SHA-256 integrity check. Download has been blocked."});
  }
  await auditStorage(ctx.admin,ctx.userId,"drive_file_download_completed",{file_id:file.id,file_size:bytes.byteLength});
  const asciiName=file.file_name.replace(/[^A-Za-z0-9._-]/g,"_").slice(0,150)||"download";
  const encodedName=encodeURIComponent(file.file_name).replace(/['()*]/g,(ch:string)=>"%"+ch.charCodeAt(0).toString(16).toUpperCase());
  return new Response(bytes,{status:200,headers:{...headers,"Content-Type":file.mime_type,"Content-Length":String(bytes.byteLength),"Content-Disposition":"attachment; filename=\""+asciiName+"\"; filename*=UTF-8''"+encodedName,"X-Content-Type-Options":"nosniff"}});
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
    if (request.headers.get("x-studyspace-action") === "upload_content") return await uploadFileRequest(request);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return json(400, { error: "Invalid request body." });
    const action = String(body.action ?? "status");
    if (action === "connect") return await startConnection(request);
    if (action === "status") return await connectionStatus(request);
    if (action === "check") return await checkDriveAccess(request);
    if (action === "folders") return await listDriveFolders(request);
    if (action === "provision_folders") return await provisionDriveFolders(request);
    if (action === "upload_finalize") return await finalizeFileUpload(request, body);
    if (action === "files") return await listRegisteredFiles(request);
    if (action === "download") return await downloadRegisteredFile(request, body);
    return json(400, { error: "Unsupported action." });
  } catch (error) {
    if (error instanceof Response) return new Response(await error.text(), { status: error.status, headers });
    console.error("[Google Drive vault] Request failed:", error instanceof Error ? error.message : "unknown");
    return json(500, { error: error instanceof Error ? error.message : "Google Drive operation failed." });
  }
});
