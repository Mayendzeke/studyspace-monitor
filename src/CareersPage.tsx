import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { ArrowRight, BookOpen, CheckCircle2, FileText, ShieldCheck } from "lucide-react";
import { supabase } from "./lib/supabase";

type FilePayload = { name: string; type: string; base64: string };

const positions = [
  { key: "school_success", title: "Tutor / Educator", department: "Education", summary: "Support learners, help prepare lessons, contribute to learner success and work with schools. Practice-teaching experience is relevant." },
  { key: "content_team", title: "Academic Content & Curriculum", department: "Academic", summary: "Develop, review and improve learning materials, lesson resources, exercises and assessments." },
  { key: "support", title: "Customer Support", department: "Customer Support", summary: "Help learners, parents and schools with account questions, service issues and clear communication." },
  { key: "coo", title: "Chief Operating Officer", department: "Executive", summary: "Coordinate daily operations, service delivery, schools, teams and operational performance." },
  { key: "cto", title: "Chief Technology Officer", department: "Technology", summary: "Lead technical direction, engineering quality, platform architecture and infrastructure." },
  { key: "security_officer", title: "Security Officer", department: "Security", summary: "Support access safeguards, security operations, risk response and audit readiness." },
  { key: "devops", title: "DevOps", department: "Technology", summary: "Support deployments, infrastructure reliability, monitoring and recovery processes." },
  { key: "hr", title: "Human Resources", department: "People", summary: "Support recruitment, staff onboarding, workforce records and people operations." },
  { key: "finance", title: "Finance", department: "Finance", summary: "Support financial controls, reporting, payment records, expenses and reconciliation." },
  { key: "ai_engineer", title: "AI Engineer", department: "AI", summary: "Support AI integrations, prompt quality, model evaluation, monitoring and reliability." },
  { key: "data_analytics", title: "Data Analytics", department: "Analytics", summary: "Turn trusted business and platform data into clear reports and operational insights." },
  { key: "marketing", title: "Marketing", department: "Growth", summary: "Support brand communication, outreach, campaigns and responsible audience growth." },
  { key: "sales", title: "Sales", department: "Commercial", summary: "Support customer relationships, partnerships, subscriptions and the sales pipeline." },
  { key: "compliance", title: "Compliance", department: "Governance", summary: "Support policies, responsible data handling, audit readiness and compliance work." },
] as const;

async function functionError(reason: unknown, fallback: string) {
  const context = reason && typeof reason === "object" && "context" in reason
    ? (reason as { context?: unknown }).context : undefined;
  if (context instanceof Response) {
    try {
      const payload = await context.clone().json() as { error?: unknown; message?: unknown };
      if (typeof payload.error === "string") return payload.error;
      if (typeof payload.message === "string") return payload.message;
    } catch { /* Use the SDK message below. */ }
  }
  return reason instanceof Error ? reason.message : fallback;
}

async function encodeFile(file: File): Promise<FilePayload> {
  if (file.size <= 0 || file.size > 5 * 1024 * 1024) throw new Error("Each supporting document must be smaller than 5 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  const chunk = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunk, bytes.length)));
  }
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const mimeByExtension: Record<string, string> = {
    pdf: "application/pdf",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    txt: "text/plain",
  };
  return { name: file.name, type: file.type || mimeByExtension[extension] || "application/octet-stream", base64: btoa(binary) };
}

function FilePicker({ label, helper, file, required, onChange }: {
  label: string; helper: string; file: File | null; required?: boolean; onChange: (file: File | null) => void;
}) {
  const inputId = required ? "careers-cv-upload" : "careers-qualification-upload";
  const inputRef = useRef<HTMLInputElement>(null);
  return <div className="career-file-picker">
    <label className="career-file-label" htmlFor={inputId}><FileText size={17}/><strong>{label}{required ? " *" : ""}</strong></label>
    <input ref={inputRef} id={inputId} type="file" accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
      required={required} onChange={event => onChange(event.target.files?.[0] ?? null)}/>
    <span className="career-file-helper">{file ? file.name + " · " + (file.size / 1024 / 1024).toFixed(2) + " MB" : helper}</span>
    {file && <button type="button" className="career-file-remove" onClick={() => { if (inputRef.current) inputRef.current.value = ""; onChange(null); }}>Remove</button>}
  </div>;
}

export default function CareersPage() {
  const [positionKey, setPositionKey] = useState<string>("school_success");
  const [fullName, setFullName] = useState("");
  const [preferredName, setPreferredName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [country, setCountry] = useState("Eswatini");
  const [qualification, setQualification] = useState("");
  const [education, setEducation] = useState("");
  const [experience, setExperience] = useState("");
  const [motivation, setMotivation] = useState("");
  const [references, setReferences] = useState("");
  const [employmentPreference, setEmploymentPreference] = useState("Open to discussion");
  const [cv, setCv] = useState<File | null>(null);
  const [qualificationsFile, setQualificationsFile] = useState<File | null>(null);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !supabase) { setError("The application service is not available at the moment. Please try again later."); return; }
    if (!cv) { setError("Please attach your CV or résumé."); return; }
    if (cv.size > 5 * 1024 * 1024 || (qualificationsFile && qualificationsFile.size > 5 * 1024 * 1024)) {
      setError("Each document must be smaller than 5 MB."); return;
    }
    setBusy(true); setError("");
    try {
      const [cvPayload, qualificationPayload] = await Promise.all([
        encodeFile(cv),
        qualificationsFile ? encodeFile(qualificationsFile) : Promise.resolve(null),
      ]);
      const { data, error: invokeError } = await supabase.functions.invoke("apply-studyspace-careers", {
        body: {
          fullName, preferredName, email, phone, location, country, positionKey,
          qualification, education, experience, motivation, references,
          employmentPreference, privacyAccepted, website,
          cv: cvPayload, qualifications: qualificationPayload,
        },
      });
      if (invokeError) throw new Error(await functionError(invokeError, "Your application could not be submitted."));
      if (data?.error) throw new Error(String(data.error));
      if (!data?.success || !data?.reference) throw new Error("The server did not confirm your application. Please try again.");
      setReference(String(data.reference));
      setSuccessMessage(String(data.message ?? "Your application has been received."));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your application could not be submitted. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return <main className="careers-page">
    <header className="careers-topbar">
      <a className="careers-brand" href="/studyspace-monitor/">
        <span className="careers-brand-mark"><img src="/studyspace-monitor/favicon.svg" alt="" /></span>
        <span><strong>Study Space</strong><small>CAREERS · A Λ CONSORTIUM COMPANY</small></span>
      </a>
      <a className="careers-monitor-link" href="/studyspace-monitor/">Monitor sign in <ArrowRight size={15}/></a>
    </header>

    <section className="careers-hero">
      <div className="careers-hero-copy">
        <span className="careers-eyebrow"><span/> CAREERS AT STUDY SPACE</span>
        <h1>Make room for <em>your potential.</em></h1>
        <p>We are building a brighter way to learn in Eswatini. Join a team that values education, thoughtful service and responsible innovation.</p>
        <div className="careers-hero-points">
          <span><ShieldCheck size={16}/> Reviewed applications</span>
          <span><BookOpen size={16}/> Education with purpose</span>
        </div>
      </div>
      <div className="careers-hero-card">
        <span className="careers-hero-icon"><img src="/studyspace-monitor/favicon.svg" alt="Study Space" width="40" height="40" /></span>
        <strong>Good people build better learning experiences.</strong>
        <p>Whether your background is teaching, technology, operations or customer care, tell us how you can contribute.</p>
        <a href="#apply">Explore roles <ArrowRight size={15}/></a>
      </div>
    </section>

    <section className="careers-roles" id="positions">
      <div className="careers-section-heading">
        <span className="careers-eyebrow">OPPORTUNITIES</span>
        <h2>Find your place at Study Space.</h2>
        <p>Choose the role that best reflects your experience. Final job title and responsibilities are confirmed during review.</p>
      </div>
      <div className="careers-role-grid">
        {positions.map(position => <button type="button" key={position.key} className={"careers-role-card" + (positionKey === position.key ? " selected" : "")}
          onClick={() => { setPositionKey(position.key); document.getElementById("apply")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
          <span className="careers-role-department">{position.department}</span>
          <strong>{position.title}</strong>
          <span>{position.summary}</span>
          <small>{positionKey === position.key ? "Selected role" : "Select this position"} <ArrowRight size={13}/></small>
        </button>)}
      </div>
    </section>

    <section className="careers-apply" id="apply">
      <div className="careers-apply-intro">
        <span className="careers-eyebrow">YOUR NEXT CHAPTER</span>
        <h2>Apply to join us.</h2>
        <p>Complete the form and attach your CV. Applications are reviewed by authorised Study Space management.</p>
        <div className="careers-process">
          <div><span>01</span><p><strong>Submit</strong><small>Your details and supporting documents arrive securely.</small></p></div>
          <div><span>02</span><p><strong>Review</strong><small>We may contact you about an interview or further information.</small></p></div>
          <div><span>03</span><p><strong>Decision</strong><small>Only approved candidates receive a staff invitation.</small></p></div>
        </div>
        <div className="careers-privacy-note"><ShieldCheck size={17}/><span>Your CV and personal details are stored in private recruitment storage. They are not displayed publicly.</span></div>
      </div>

      <div className="careers-form-shell">
        {reference ? <div className="career-success" role="status">
          <span className="career-success-icon"><CheckCircle2 size={34}/></span>
          <span className="careers-eyebrow">APPLICATION RECEIVED</span>
          <h2>Thank you for applying.</h2>
          <p>{successMessage}</p>
          <div className="career-reference"><small>YOUR APPLICATION REFERENCE</small><strong>{reference}</strong><button type="button" onClick={() => void navigator.clipboard?.writeText(reference)}>Copy reference</button></div>
          <p className="career-success-footnote">Keep this reference for your records. Submitting an application does not create a staff account or guarantee employment.</p>
          <button type="button" className="career-submit" onClick={() => window.location.reload()}>Return to Careers</button>
        </div> : <form className="careers-form" onSubmit={submit}>
          <div className="careers-form-heading"><span>APPLICATION FORM</span><strong>Tell us about yourself.</strong><small>Fields marked * are required.</small></div>
          {error && <div className="career-error" role="alert">{error}</div>}
          <label className="career-honeypot" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={website} onChange={event => setWebsite(event.target.value)}/></label>
          <div className="career-form-grid">
            <label>Full legal name *<input required minLength={2} maxLength={120} value={fullName} onChange={event => setFullName(event.target.value)} autoComplete="name" placeholder="Your full name"/></label>
            <label>Preferred name<input maxLength={120} value={preferredName} onChange={event => setPreferredName(event.target.value)} placeholder="What should we call you?"/></label>
            <label>Email address *<input required type="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" placeholder="you@example.com"/></label>
            <label>Mobile / WhatsApp *<input required type="tel" minLength={5} maxLength={40} value={phone} onChange={event => setPhone(event.target.value)} autoComplete="tel" placeholder="+268 ..."/></label>
            <label>Town / region<input maxLength={120} value={location} onChange={event => setLocation(event.target.value)} placeholder="e.g. Mbabane"/></label>
            <label>Country *<input required maxLength={80} value={country} onChange={event => setCountry(event.target.value)} /></label>
          </div>
          <label className="career-full-field">Position selected *
            <select required value={positionKey} onChange={event => setPositionKey(event.target.value)}>
              {positions.map(position => <option key={position.key} value={position.key}>{position.title} · {position.department}</option>)}
            </select>
          </label>
          <label className="career-full-field">Highest qualification / current programme *
            <input required minLength={2} maxLength={180} value={qualification} onChange={event => setQualification(event.target.value)} placeholder="e.g. Diploma in Education, Bachelor’s degree, current studies"/>
          </label>
          <label className="career-full-field">Education and relevant training *<textarea required minLength={10} maxLength={3000} rows={3} value={education} onChange={event => setEducation(event.target.value)} placeholder="Institutions attended, qualifications, teaching practice, certificates or relevant training."/></label>
          <label className="career-full-field">Teaching, work or volunteer experience *<textarea required minLength={20} maxLength={5000} rows={4} value={experience} onChange={event => setExperience(event.target.value)} placeholder="Describe your responsibilities, achievements and relevant experience. Teaching applicants should include details of practice teaching."/></label>
          <label className="career-full-field">Why are you interested in this position? *<textarea required minLength={20} maxLength={3000} rows={3} value={motivation} onChange={event => setMotivation(event.target.value)} placeholder="Tell us what you would bring to Study Space."/></label>
          <div className="career-form-grid">
            <label>References (optional)<textarea rows={3} maxLength={2000} value={references} onChange={event => setReferences(event.target.value)} placeholder="Name, relationship and contact details."/></label>
            <label>Preferred arrangement<select value={employmentPreference} onChange={event => setEmploymentPreference(event.target.value)}><option>Open to discussion</option><option>Full time</option><option>Part time</option><option>Contract</option><option>Internship</option><option>Volunteer</option></select></label>
          </div>
          <div className="career-upload-grid">
            <FilePicker label="CV / résumé" helper="PDF, DOC or DOCX · max 5 MB" file={cv} required onChange={setCv}/>
            <FilePicker label="Qualifications / certificates" helper="Optional · PDF, DOC or DOCX · max 5 MB" file={qualificationsFile} onChange={setQualificationsFile}/>
          </div>
          <label className="career-consent"><input required type="checkbox" checked={privacyAccepted} onChange={event => setPrivacyAccepted(event.target.checked)}/>
            <span>I confirm that the information is accurate and acknowledge that Study Space may use these details and documents to assess this application and contact me about recruitment. I understand that submission does not create an employee account.</span>
          </label>
          <button type="submit" className="career-submit" disabled={busy}>
            {busy ? <><span className="career-spinner"/> Submitting securely…</> : <><FileText size={17}/> Submit application</>}
          </button>
          <p className="career-form-footnote">Your documents are uploaded to private Study Space storage. Only authorised recruitment managers can access them.</p>
        </form>}
      </div>
    </section>

    <footer className="careers-footer">
      <a className="careers-brand" href="/studyspace-monitor/"><span className="careers-brand-mark"><img src="/studyspace-monitor/favicon.svg" alt="" /></span><span><strong>Study Space</strong><small>A Λ CONSORTIUM COMPANY</small></span></a>
      <span>© {new Date().getFullYear()} Study Space. Education with purpose.</span>
    </footer>
  </main>;
}
