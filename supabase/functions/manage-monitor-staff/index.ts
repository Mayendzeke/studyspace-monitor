import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function getNamedKey(variable: string): string | undefined {
  const raw = Deno.env.get(variable);
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    const value = parsed?.default;
    return typeof value === "string" && value.length > 0 ? value : undefined;
  } catch {
    return undefined;
  }
}
const publishableKey = () => getNamedKey("SUPABASE_PUBLISHABLE_KEYS") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const secretKey = () => getNamedKey("SUPABASE_SECRET_KEYS") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const configuredOrigin = Deno.env.get("APP_ORIGIN");
const allowedOrigin = (() => {
  if (!configuredOrigin) return undefined;
  try { return new URL(configuredOrigin).origin; } catch { return undefined; }
})();
const headers = {
  "Access-Control-Allow-Origin": allowedOrigin ?? "null",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
};
const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers });

const STAFF_ROLES = new Set([
  "coo", "cto", "security_officer", "devops", "support", "finance", "hr",
  "data_analytics", "ai_engineer", "school_success", "content_team",
  "marketing", "sales", "compliance",
]);

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json(405, { error: "Method not allowed." });

  const origin = request.headers.get("Origin");
  if (!allowedOrigin || !origin || origin !== allowedOrigin) return json(403, { error: "This application origin is not allowed." });
  const authorization = request.headers.get("Authorization");
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!accessToken) return json(401, { error: "Sign in is required." });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = publishableKey();
  const serviceKey = secretKey();
  if (!url || !anonKey || !serviceKey) return json(500, { error: "Monitor staff provisioning is not configured." });

  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization! } },
    auth: { persistSession: false },
  });
  const { data: authData, error: authError } = await caller.auth.getUser(accessToken);
  if (authError || !authData.user) return json(401, { error: "Sign in is required." });
  const { data: assurance, error: assuranceError } = await caller.auth.mfa.getAuthenticatorAssuranceLevel(accessToken);
  if (assuranceError || assurance.currentLevel !== "aal2") return json(403, { error: "Founder authenticator verification is required." });

  const [{ data: founder, error: founderError }, { data: roleManager, error: permissionError }, { data: profile, error: profileError }] = await Promise.all([
    caller.rpc("main_is_founder"),
    caller.rpc("main_has_permission", { required_permission: "roles.manage" }),
    caller.from("profiles").select("account_status").eq("id", authData.user.id).single(),
  ]);
  if (founderError || founder !== true || permissionError || roleManager !== true || profileError || profile?.account_status !== "active") {
    return json(403, { error: "Only the active Founder with verified MFA can activate department accounts." });
  }

  let body: { action?: string; staffId?: string; email?: string; fullName?: string; roleKey?: string; redirectTo?: string };
  try { body = await request.json(); } catch { return json(400, { error: "Invalid request body." }); }
  const action = String(body.action ?? "invite").trim();
  const staffId = String(body.staffId ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const fullName = String(body.fullName ?? "").replace(/\s+/g, " ").trim();
  const roleKey = String(body.roleKey ?? "").trim();
  const redirectTo = String(body.redirectTo ?? "").trim();

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  if (action === "activate" || action === "deactivate") {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(staffId)) {
      return json(400, { error: "A valid staff account ID is required." });
    }
    const { data: targetProfile, error: targetError } = await admin.from("profiles")
      .select("id,role,account_status").eq("id", staffId).single();
    if (targetError || !targetProfile || targetProfile.role !== "staff") {
      return json(404, { error: "Staff profile not found. Learner and Founder accounts cannot be managed here." });
    }
    const nextStatus = action === "activate" ? "active" : "disabled";
    if (targetProfile.account_status === nextStatus) {
      return json(200, { success: true, accountStatus: nextStatus, message: "Staff account is already " + nextStatus + "." });
    }
    const { error: updateError } = await admin.from("profiles").update({
      account_status: nextStatus,
      updated_at: new Date().toISOString(),
    }).eq("id", staffId).eq("role", "staff");
    if (updateError) return json(500, { error: "Staff account status could not be updated: " + updateError.message });
    const { error: auditError } = await admin.from("audit_events").insert({
      actor_id: authData.user.id,
      event_type: action === "activate" ? "monitor_staff_account_activated" : "monitor_staff_account_deactivated",
      target_type: "profile",
      target_id: staffId,
      details: { previous_status: targetProfile.account_status, account_status: nextStatus },
    });
    if (auditError) {
      await admin.from("profiles").update({ account_status: targetProfile.account_status }).eq("id", staffId).eq("role", "staff");
      return json(500, { error: "The account-status audit could not be recorded. The change was rolled back." });
    }
    return json(200, { success: true, accountStatus: nextStatus, message: "Staff account " + (action === "activate" ? "activated." : "deactivated. Existing role assignments are preserved.") });
  }
  if (action !== "invite") return json(400, { error: "Unsupported staff management action." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    console.warn("[manage-monitor-staff] invite rejected", { code: "INVALID_EMAIL", action });
    return json(400, { error: "Enter a valid staff email address.", code: "INVALID_EMAIL" });
  }
  if (fullName.length < 2 || fullName.length > 120) {
    console.warn("[manage-monitor-staff] invite rejected", { code: "INVALID_FULL_NAME", action });
    return json(400, { error: "Enter the staff member's full name (2–120 characters).", code: "INVALID_FULL_NAME" });
  }
  if (!STAFF_ROLES.has(roleKey)) {
    console.warn("[manage-monitor-staff] invite rejected", { code: "INVALID_STAFF_ROLE", action, roleKey });
    return json(400, { error: "Choose a valid department role. Founder access cannot be created here.", code: "INVALID_STAFF_ROLE" });
  }
  let safeRedirectTo = "";
  try {
    const target = new URL(redirectTo);
    if (target.origin !== allowedOrigin || !target.pathname.startsWith("/")) throw new Error("invalid redirect");
    target.search = "";
    target.hash = "";
    safeRedirectTo = target.toString();
  } catch {
    console.warn("[manage-monitor-staff] invite rejected", { code: "INVALID_REDIRECT", action, requestOrigin: origin });
    return json(400, { error: "The invitation redirect must point to the approved Study Space Monitor origin.", code: "INVALID_REDIRECT" });
  }

  const { data: role, error: roleError } = await admin.from("main_roles").select("id").eq("role_key", roleKey).single();
  if (roleError || !role) return json(500, { error: "The selected department role is not registered." });

  const { data: invitation, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName, preferred_name: fullName, monitor_staff: true },
    redirectTo: safeRedirectTo,
  });
  if (inviteError || !invitation.user) {
    const providerMessage = inviteError?.message ?? "Supabase did not return the invited account.";
    if (/already|registered|exists/i.test(providerMessage)) {
      console.warn("[manage-monitor-staff] invite rejected", { code: "ACCOUNT_ALREADY_REGISTERED", action, roleKey });
      return json(409, {
        error: "This email is already registered. If it belongs to an existing staff member, select that profile under Assign department access. Learner and Founder accounts cannot be converted into staff accounts; use a separate work email for a new staff identity.",
        code: "ACCOUNT_ALREADY_REGISTERED",
      });
    }
    console.warn("[manage-monitor-staff] invite failed", { code: "INVITATION_FAILED", action, roleKey });
    return json(409, {
      error: "The staff invitation could not be created. Check the work email and invitation redirect, then try again.",
      code: "INVITATION_FAILED",
    });
  }

  const invitedStaffId = invitation.user.id;
  const rollback = async () => {
    await admin.from("main_user_roles").delete().eq("user_id", invitedStaffId).eq("role_id", role.id);
    await admin.from("profiles").delete().eq("id", invitedStaffId);
    await admin.auth.admin.deleteUser(invitedStaffId);
  };

  const { error: profileUpsertError } = await admin.from("profiles").upsert({
    id: invitedStaffId,
    role: "staff",
    account_status: "active",
    full_name: fullName,
    preferred_name: fullName,
    updated_at: new Date().toISOString(),
  }, { onConflict: "id" });
  if (profileUpsertError) {
    await rollback();
    return json(500, { error: "The staff profile could not be activated. The invitation was rolled back: " + profileUpsertError.message });
  }

  const { error: assignmentError } = await admin.from("main_user_roles").upsert({
    user_id: invitedStaffId,
    role_id: role.id,
    assigned_by: authData.user.id,
    assigned_at: new Date().toISOString(),
    expires_at: null,
  }, { onConflict: "user_id,role_id" });
  if (assignmentError) {
    await rollback();
    return json(500, { error: "The department role could not be assigned. The invitation was rolled back: " + assignmentError.message });
  }

  const { error: auditError } = await admin.from("audit_events").insert({
    actor_id: authData.user.id,
    event_type: "monitor_staff_invited_and_activated",
    target_type: "profile",
    target_id: invitedStaffId,
    details: { role_key: roleKey, department_account: true },
  });
  if (auditError) {
    await rollback();
    return json(500, { error: "The activation audit could not be recorded. The invitation was rolled back." });
  }

  return json(200, {
    success: true,
    staff: { id: invitedStaffId, email, fullName, roleKey, accountStatus: "active" },
    message: "Department account activated and invitation email sent. The staff member must accept the invitation and set a password before signing in.",
  });
});
