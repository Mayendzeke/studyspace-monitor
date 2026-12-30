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

const secretKey = () => getNamedKey("SUPABASE_SECRET_KEYS") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const allowedOrigin = Deno.env.get("APP_ORIGIN") ?? "";
const bucket = "studyspace-recruitment";
const MAX_BODY_BYTES = 11 * 1024 * 1024;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const positions: Record<string, string> = {
  coo: "Chief Operating Officer",
  cto: "Chief Technology Officer",
  security_officer: "Security Officer",
  devops: "DevOps",
  support: "Customer Support",
  finance: "Finance",
  hr: "Human Resources",
  data_analytics: "Data Analytics",
  ai_engineer: "AI Engineer",
  school_success: "Tutor / Educator — Education & School Success",
  content_team: "Academic Content & Curriculum",
  marketing: "Marketing",
  sales: "Sales",
  compliance: "Compliance",
};

const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin || "null",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
};

function json(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), { status, headers: corsHeaders });
}

type UploadInput = { name?: string; type?: string; base64?: string };

function decodeUpload(input: UploadInput | undefined, label: string) {
  if (!input || !input.base64) return null;
  const name = String(input.name ?? "document").replace(/[\\/\\\\\u0000-\u001f]/g, "_").slice(0, 120);
  const type = String(input.type ?? "").toLowerCase();
  const allowedTypes = new Set([
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
  ]);
  if (!allowedTypes.has(type)) throw new Error(`${label} must be a PDF, Word document or plain text file.`);
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  const allowedExtensions = new Set(["pdf", "doc", "docx", "txt"]);
  if (!allowedExtensions.has(extension)) throw new Error(`${label} has an unsupported file extension.`);
  let binary: string;
  try { binary = atob(input.base64); } catch { throw new Error(`${label} could not be decoded. Please choose the file again.`); }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_FILE_BYTES) {
    throw new Error(`${label} must be smaller than 5 MB.`);
  }
  return { name, type, bytes };
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "Method not allowed." });

  const origin = request.headers.get("Origin") ?? "";
  if (!allowedOrigin || origin !== allowedOrigin) {
    return json(403, { error: "This Careers form can only be submitted from the official Study Space website." });
  }

  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return json(413, { error: "Your application is too large. Keep each supporting document under 5 MB." });
  }

  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); } catch { return json(400, { error: "The application could not be read. Please check the form and try again." }); }

  // Honeypot field: bots receive a neutral response and no record is created.
  if (String(body.website ?? "").trim()) return json(200, { success: true, reference: null });

  const fullName = String(body.fullName ?? "").replace(/\s+/g, " ").trim();
  const preferredName = String(body.preferredName ?? "").replace(/\s+/g, " ").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const phone = String(body.phone ?? "").trim();
  const location = String(body.location ?? "").trim();
  const country = String(body.country ?? "Eswatini").trim();
  const positionKey = String(body.positionKey ?? "").trim();
  const qualification = String(body.qualification ?? "").trim();
  const education = String(body.education ?? "").trim();
  const experience = String(body.experience ?? "").trim();
  const motivation = String(body.motivation ?? "").trim();
  const referencesText = String(body.references ?? "").trim();
  const employmentPreference = String(body.employmentPreference ?? "").trim();
  const privacyAccepted = body.privacyAccepted === true;

  if (fullName.length < 2 || fullName.length > 120) return json(400, { error: "Enter your full name (2–120 characters)." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return json(400, { error: "Enter a valid email address." });
  if (phone.length < 5 || phone.length > 40) return json(400, { error: "Enter a valid mobile or WhatsApp number." });
  if (!positions[positionKey]) return json(400, { error: "Choose one of the advertised positions." });
  if (qualification.length < 2 || qualification.length > 180) return json(400, { error: "Enter your highest qualification or current programme." });
  if (education.length < 10 || education.length > 3000) return json(400, { error: "Add a little more detail about your education and training." });
  if (experience.length < 20 || experience.length > 5000) return json(400, { error: "Describe your relevant teaching, work or volunteer experience." });
  if (motivation.length < 20 || motivation.length > 3000) return json(400, { error: "Tell us why you are interested in the role." });
  if (!privacyAccepted) return json(400, { error: "Please acknowledge the recruitment privacy notice before submitting." });

  const serviceKey = secretKey();
  const url = Deno.env.get("SUPABASE_URL");
  if (!serviceKey || !url) return json(500, { error: "The Careers submission service is not configured." });
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const recent = await admin.from("monitor_recruitment_applications")
    .select("id", { count: "exact", head: true })
    .eq("applicant_email", email)
    .gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
  if (recent.error) return json(500, { error: "Applications are temporarily unavailable. Please try again later." });
  if ((recent.count ?? 0) >= 3) return json(429, { error: "We have received several applications from this email recently. Please contact Study Space for assistance." });

  let cv: ReturnType<typeof decodeUpload>;
  let qualifications: ReturnType<typeof decodeUpload>;
  try {
    cv = decodeUpload(body.cv as UploadInput | undefined, "Your CV");
    qualifications = decodeUpload(body.qualifications as UploadInput | undefined, "Your qualifications document");
    if (!cv) return json(400, { error: "Please attach your CV or résumé before submitting." });
  } catch (error) {
    return json(400, { error: error instanceof Error ? error.message : "A supporting document is invalid." });
  }

  const applicationId = crypto.randomUUID();
  const safePath = (fileName: string) => fileName.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-90) || "document";
  const cvPath = `applications/${applicationId}/cv-${crypto.randomUUID()}-${safePath(cv.name)}`;
  const cvUpload = await admin.storage.from(bucket).upload(cvPath, cv.bytes, { contentType: cv.type, upsert: false });
  if (cvUpload.error) return json(500, { error: "Your CV could not be stored securely. Please try again." });

  let qualificationsPath: string | null = null;
  if (qualifications) {
    qualificationsPath = `applications/${applicationId}/qualifications-${crypto.randomUUID()}-${safePath(qualifications.name)}`;
    const upload = await admin.storage.from(bucket).upload(qualificationsPath, qualifications.bytes, { contentType: qualifications.type, upsert: false });
    if (upload.error) {
      await admin.storage.from(bucket).remove([cvPath]);
      return json(500, { error: "Your qualifications document could not be stored securely. Please try again." });
    }
  }

  const { data, error } = await admin.from("monitor_recruitment_applications").insert({
    id: applicationId,
    applicant_full_name: fullName,
    applicant_preferred_name: preferredName || null,
    applicant_email: email,
    applicant_phone: phone,
    applicant_location: location || null,
    applicant_country: country || "Eswatini",
    position_key: positionKey,
    position_title: positions[positionKey],
    highest_qualification: qualification,
    education_summary: education,
    experience_summary: experience,
    motivation,
    references_text: referencesText || null,
    employment_preference: employmentPreference || null,
    cv_path: cvPath,
    cv_file_name: cv.name,
    qualifications_path: qualificationsPath,
    qualifications_file_name: qualifications?.name ?? null,
    privacy_notice_accepted_at: new Date().toISOString(),
    source: "public_careers_portal",
  }).select("application_ref").single();

  if (error || !data?.application_ref) {
    const cleanup = [cvPath, ...(qualificationsPath ? [qualificationsPath] : [])];
    await admin.storage.from(bucket).remove(cleanup);
    return json(500, { error: "Your application could not be recorded securely. Please try again." });
  }

  return json(200, {
    success: true,
    reference: data.application_ref,
    message: "Your application has been received. Study Space will contact you if further information or an interview is required.",
  });
});
