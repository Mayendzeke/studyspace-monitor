import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { ArrowDownToLine, CheckCircle2, ClipboardList, RefreshCw, Send, ShieldCheck, UserRound, X } from "lucide-react";
import "./recruitment.css";

type ApplicationStatus = "submitted" | "reviewing" | "shortlisted" | "interview" | "approved" | "invited" | "rejected" | "withdrawn";
type Application = {
  id: string;
  application_ref: string;
  applicant_full_name: string;
  applicant_preferred_name: string | null;
  applicant_email: string;
  applicant_phone: string;
  applicant_location: string | null;
  applicant_country: string;
  position_key: string;
  position_title: string;
  highest_qualification: string;
  education_summary: string;
  experience_summary: string;
  motivation: string;
  references_text: string | null;
  employment_preference: string | null;
  cv_path: string;
  cv_file_name: string;
  qualifications_path: string | null;
  qualifications_file_name: string | null;
  status: ApplicationStatus;
  review_notes: string | null;
  created_at: string;
  hired_profile_id: string | null;
};
const stages: ApplicationStatus[] = ["submitted", "reviewing", "shortlisted", "interview", "approved", "invited", "rejected", "withdrawn"];

async function functionError(reason: unknown, fallback: string) {
  const context = reason && typeof reason === "object" && "context" in reason
    ? (reason as { context?: unknown }).context : undefined;
  if (context instanceof Response) {
    try {
      const body = await context.clone().json() as { error?: unknown; message?: unknown };
      if (typeof body.error === "string") return body.error;
      if (typeof body.message === "string") return body.message;
    } catch { /* Use the SDK error below. */ }
  }
  return reason instanceof Error ? reason.message : fallback;
}

function date(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export default function RecruitmentPanel() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [reviewStatus, setReviewStatus] = useState<ApplicationStatus>("submitted");
  const [reviewNotes, setReviewNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cvUrl, setCvUrl] = useState("");
  const [qualificationUrl, setQualificationUrl] = useState("");

  const refresh = useCallback(async () => {
    if (!supabase) { setError("The shared backend is not configured."); setLoading(false); return; }
    setLoading(true); setError("");
    const { data, error: queryError } = await supabase.from("monitor_recruitment_applications")
      .select("id,application_ref,applicant_full_name,applicant_preferred_name,applicant_email,applicant_phone,applicant_location,applicant_country,position_key,position_title,highest_qualification,education_summary,experience_summary,motivation,references_text,employment_preference,cv_path,cv_file_name,qualifications_path,qualifications_file_name,status,review_notes,created_at,hired_profile_id")
      .order("created_at", { ascending: false }).limit(200);
    if (queryError) setError("Applications could not be loaded. Confirm your Founder / HR permissions. " + queryError.message);
    else {
      const rows = (data ?? []) as Application[];
      setApplications(rows);
      setSelectedId(current => rows.some(row => row.id === current) ? current : rows[0]?.id ?? "");
    }
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const visible = useMemo(() => applications.filter(item => {
    const query = search.trim().toLowerCase();
    const matchesQuery = !query || [item.applicant_full_name, item.applicant_email, item.application_ref, item.position_title].some(value => value.toLowerCase().includes(query));
    return matchesQuery && (statusFilter === "all" || item.status === statusFilter);
  }), [applications, search, statusFilter]);
  const selected = applications.find(item => item.id === selectedId) ?? null;

  useEffect(() => {
    let active = true;
    setCvUrl(""); setQualificationUrl("");
    if (!supabase || !selected) return () => { active = false; };
    void (async () => {
      const cv = await supabase!.storage.from("studyspace-recruitment").createSignedUrl(selected.cv_path, 300);
      if (active && !cv.error && cv.data?.signedUrl) setCvUrl(cv.data.signedUrl);
      if (selected.qualifications_path) {
        const qualification = await supabase!.storage.from("studyspace-recruitment").createSignedUrl(selected.qualifications_path, 300);
        if (active && !qualification.error && qualification.data?.signedUrl) setQualificationUrl(qualification.data.signedUrl);
      }
    })();
    return () => { active = false; };
  }, [selectedId, selected?.cv_path, selected?.qualifications_path]);

  useEffect(() => {
    if (!selected) return;
    setReviewStatus(selected.status);
    setReviewNotes(selected.review_notes ?? "");
  }, [selectedId]);

  const saveReview = async () => {
    if (!supabase || !selected) return;
    setSaving(true); setError(""); setNotice("");
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) { setError(userError?.message || "Your session could not be verified."); setSaving(false); return; }
    const { error: updateError } = await supabase.from("monitor_recruitment_applications").update({
      status: reviewStatus,
      review_notes: reviewNotes.trim() || null,
      reviewed_by: userData.user.id,
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq("id", selected.id);
    if (updateError) setError("The review could not be saved: " + updateError.message);
    else { setNotice("Application review saved."); await refresh(); }
    setSaving(false);
  };

  const inviteApplicant = async () => {
    if (!supabase || !selected || selected.status !== "approved") return;
    if (selected.hired_profile_id) { setError("This application is already linked to a staff account."); return; }
    setInviting(true); setError(""); setNotice("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("manage-monitor-staff", {
        body: {
          action: "invite",
          email: selected.applicant_email,
          fullName: selected.applicant_full_name,
          roleKey: selected.position_key,
          redirectTo: window.location.origin + window.location.pathname,
        },
      });
      if (invokeError) throw new Error(await functionError(invokeError, "The staff invitation could not be created."));
      if (data?.error) throw new Error(String(data.error));
      const staffId = data?.staff?.id;
      if (!data?.success || typeof staffId !== "string") throw new Error("The staff invitation was not confirmed by the server.");
      const { error: updateError } = await supabase.from("monitor_recruitment_applications").update({
        status: "invited",
        hired_profile_id: staffId,
        updated_at: new Date().toISOString(),
      }).eq("id", selected.id);
      if (updateError) throw new Error("The staff account was created, but its application link could not be saved. Record reference: " + selected.application_ref + ". " + updateError.message);
      setNotice("Staff invitation sent. The new account has the approved department role and must accept the invitation before signing in.");
      await refresh();
    } catch (reason) {
      setError(await functionError(reason, "The staff invitation could not be created."));
    } finally { setInviting(false); }
  };

  const counts = useMemo(() => ({
    total: applications.length,
    submitted: applications.filter(item => item.status === "submitted").length,
    review: applications.filter(item => ["reviewing", "shortlisted", "interview", "approved"].includes(item.status)).length,
    invited: applications.filter(item => item.status === "invited").length,
  }), [applications]);

  return <section className="panel recruitment-panel">
    <div className="panel-heading"><div><h2>Careers & recruitment</h2><p>Review applications from the public Study Space Careers portal. No staff account is created until you approve and invite a candidate.</p></div><ClipboardList size={19}/></div>
    <div className="recruitment-link-row"><div><strong>Public application link</strong><span>Share this address with candidates and applicants.</span><code>https://mayendzeke.github.io/studyspace-monitor/careers/</code></div><button type="button" className="secondary-button" onClick={() => void navigator.clipboard?.writeText("https://mayendzeke.github.io/studyspace-monitor/careers/")}>Copy link</button></div>
    <div className="recruitment-metrics"><article><small>APPLICATIONS</small><strong>{counts.total}</strong></article><article><small>NEW</small><strong>{counts.submitted}</strong></article><article><small>IN REVIEW</small><strong>{counts.review}</strong></article><article><small>INVITED</small><strong>{counts.invited}</strong></article></div>
    {error && <p className="inline-message error-message" role="alert">{error}</p>}
    {notice && <p className="inline-message success-message" role="status">{notice}</p>}
    <div className="recruitment-toolbar">
      <input aria-label="Search applications" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, email, role or reference"/>
      <select aria-label="Filter application status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="all">All statuses</option>{stages.map(stage => <option key={stage} value={stage}>{stage.replaceAll("_", " ")}</option>)}</select>
      <button type="button" className="secondary-button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={14}/>{loading ? "Refreshing…" : "Refresh"}</button>
    </div>
    <div className="recruitment-workspace">
      <div className="recruitment-list">
        {loading ? <div className="recruitment-empty">Loading applications…</div> : visible.length ? visible.map(item => <button type="button" key={item.id} className={"recruitment-candidate" + (selectedId === item.id ? " active" : "")} onClick={() => setSelectedId(item.id)}>
          <span className="recruitment-avatar">{(item.applicant_preferred_name || item.applicant_full_name).trim().slice(0, 1).toUpperCase()}</span>
          <span className="recruitment-candidate-copy"><strong>{item.applicant_full_name}</strong><small>{item.position_title}</small><small>{item.application_ref} · {date(item.created_at)}</small></span>
          <span className={"recruitment-status status-" + item.status}>{item.status.replaceAll("_", " ")}</span>
        </button>) : <div className="recruitment-empty">{applications.length ? "No applications match this filter." : "No applications have been received yet. Share the Careers link to begin recruitment."}</div>}
      </div>
      <div className="recruitment-detail">
        {!selected ? <div className="recruitment-empty"><UserRound size={23}/><strong>Select an application</strong><span>Candidate details and review actions will appear here.</span></div> : <>
          <div className="recruitment-detail-head"><div><span className="recruitment-ref">{selected.application_ref}</span><h3>{selected.applicant_full_name}</h3><p>{selected.position_title} · {selected.applicant_country}</p></div><span className={"recruitment-status status-" + selected.status}>{selected.status}</span></div>
          <div className="recruitment-facts"><div><small>EMAIL</small><a href={"mailto:" + selected.applicant_email}>{selected.applicant_email}</a></div><div><small>PHONE</small><a href={"tel:" + selected.applicant_phone}>{selected.applicant_phone}</a></div><div><small>LOCATION</small><span>{selected.applicant_location || "Not provided"}</span></div><div><small>QUALIFICATION</small><span>{selected.highest_qualification}</span></div><div><small>ARRANGEMENT</small><span>{selected.employment_preference || "Open to discussion"}</span></div><div><small>SUBMITTED</small><span>{date(selected.created_at)}</span></div></div>
          <div className="recruitment-document-row"><a href={cvUrl || undefined} target="_blank" rel="noreferrer" className={!cvUrl ? "disabled" : ""}><ArrowDownToLine size={15}/> {selected.cv_file_name}</a>{selected.qualifications_path && <a href={qualificationUrl || undefined} target="_blank" rel="noreferrer" className={!qualificationUrl ? "disabled" : ""}><ArrowDownToLine size={15}/> {selected.qualifications_file_name || "Qualifications"}</a>}</div>
          <section className="recruitment-answer"><strong>Education & training</strong><p>{selected.education_summary}</p></section>
          <section className="recruitment-answer"><strong>Teaching / work experience</strong><p>{selected.experience_summary}</p></section>
          <section className="recruitment-answer"><strong>Motivation</strong><p>{selected.motivation}</p></section>
          {selected.references_text && <section className="recruitment-answer"><strong>References</strong><p>{selected.references_text}</p></section>}
          <div className="recruitment-review"><label>Application stage<select value={reviewStatus} onChange={event => setReviewStatus(event.target.value as ApplicationStatus)}>{stages.map(stage => <option key={stage} value={stage}>{stage.replaceAll("_", " ")}</option>)}</select></label>
            <label>Private review notes<textarea rows={3} maxLength={4000} value={reviewNotes} onChange={event => setReviewNotes(event.target.value)} placeholder="Internal notes for the recruitment team. Not visible to the applicant."/></label>
            <div className="recruitment-actions"><button type="button" className="secondary-button" onClick={() => void saveReview()} disabled={saving}>{saving ? "Saving…" : "Save review"}</button>
              <button type="button" className="primary-button" onClick={() => void inviteApplicant()} disabled={inviting || selected.status !== "approved" || !!selected.hired_profile_id}><Send size={14}/>{inviting ? "Sending invitation…" : selected.status === "invited" ? "Invitation sent" : "Approve & invite"}</button>
            </div>
            <p className="recruitment-security-note"><ShieldCheck size={14}/> Approve the application and save its stage before sending an invitation. The invite creates a staff profile with only the selected department role. Founder access cannot be assigned here.</p>
            {selected.status === "approved" && <p className="recruitment-invite-note"><CheckCircle2 size={14}/> Approved. You can now send the secure staff invitation.</p>}
          </div>
        </>}
      </div>
    </div>
  </section>;
}
