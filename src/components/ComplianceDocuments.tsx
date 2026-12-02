import { Download, ExternalLink, FileCheck2, ShieldCheck } from 'lucide-react'

async function downloadDocument(path: string) {
  const url = raw + path
  try {
    const response = await fetch(url)
    if (!response.ok) throw new Error('Download unavailable')
    const blob = await response.blob()
    const objectUrl = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = objectUrl
    anchor.download = path.split('/').pop() || 'studyspace-document.md'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500)
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer')
  }
}

const repo = 'https://github.com/Mayendzeke/studyspace-website/blob/main/'
const raw = 'https://raw.githubusercontent.com/Mayendzeke/studyspace-website/main/'
const documents = [
  { title: 'Privacy Policy', description: 'Learner, guardian, account, AI and provider data handling.', path: 'docs/launch-readiness/PRIVACY-POLICY.md', category: 'Customer-facing policy', version: '2.0 draft' },
  { title: 'Terms of Service', description: 'Accounts, age eligibility, acceptable use, plans, AI and liability.', path: 'docs/launch-readiness/TERMS-OF-SERVICE.md', category: 'Customer-facing policy', version: '2.0 draft' },
  { title: 'Refund & Cancellation Policy', description: 'Fixed-duration plans, refund eligibility and request timelines.', path: 'docs/launch-readiness/REFUND-AND-CANCELLATION-POLICY.md', category: 'Customer-facing policy', version: '1.0 draft' },
  { title: 'Cookie & Local Storage Policy', description: 'Authentication, offline storage, PWA caches and optional tracking.', path: 'docs/launch-readiness/COOKIE-AND-LOCAL-STORAGE-POLICY.md', category: 'Customer-facing policy', version: '1.0 draft' },
  { title: 'Launch Readiness Audit', description: 'Evidence reviewed, findings across all 20 items and release blockers.', path: 'docs/launch-readiness/LAUNCH-READINESS-AUDIT.md', category: 'Owner / engineering record', version: '2 Dec 2026' },
  { title: 'Business & Legal Information', description: 'Operator identity, registration and public contact details to verify.', path: 'docs/launch-readiness/BUSINESS-LEGAL-INFORMATION.md', category: 'Owner / legal record', version: '1.0 draft' },
  { title: 'Third-Party Services Register', description: 'Supabase, Google, AI, hosting, payments, fonts and dependency checks.', path: 'docs/launch-readiness/THIRD-PARTY-SERVICES-REGISTER.md', category: 'Owner / technical record', version: '1.0 draft' },
  { title: 'Consent & Forms Matrix', description: 'Required terms, guardian consent, testimonial permissions and marketing.', path: 'docs/launch-readiness/CONSENT-AND-FORMS-MATRIX.md', category: 'Owner / privacy record', version: '1.0 draft' },
  { title: 'Data Retention & Deletion', description: 'Rights request handling, retention targets and deletion sequence.', path: 'docs/launch-readiness/DATA-RETENTION-AND-DELETION.md', category: 'Owner / privacy record', version: '1.0 draft' },
  { title: 'Privacy Request Register Template', description: 'Blank operational tracker for manually received data-rights requests.', path: 'docs/launch-readiness/PRIVACY-REQUEST-REGISTER-TEMPLATE.csv', category: 'Owner / privacy operations', version: 'CSV template' },
  { title: 'Accessibility Audit Checklist', description: 'WCAG 2.2 AA contrast, keyboard, screen-reader and motion checks.', path: 'docs/launch-readiness/ACCESSIBILITY-AUDIT-CHECKLIST.md', category: 'Owner / accessibility record', version: '1.0 draft' },
  { title: 'Image & Media Licensing', description: 'Asset provenance, licence evidence, attribution and alt-text register.', path: 'docs/launch-readiness/IMAGE-LICENSING-REGISTER.md', category: 'Owner / content record', version: '1.0 draft' },
]
const htmlPages = [
  { title: 'Privacy Policy — screen version', url: 'https://github.com/Mayendzeke/studyspace-website/blob/launch-readiness-2026-12/privacy.html' },
  { title: 'Terms of Service — screen version', url: 'https://github.com/Mayendzeke/studyspace-website/blob/launch-readiness-2026-12/terms.html' },
  { title: 'Refund Policy — screen version', url: 'https://github.com/Mayendzeke/studyspace-website/blob/launch-readiness-2026-12/refunds.html' },
  { title: 'Cookie Policy — screen version', url: 'https://github.com/Mayendzeke/studyspace-website/blob/launch-readiness-2026-12/cookies.html' },
  { title: 'Business Details — screen version', url: 'https://github.com/Mayendzeke/studyspace-website/blob/launch-readiness-2026-12/business.html' },
]

export default function ComplianceDocuments() {
  return <section className="compliance-documents">
    <div className="page-heading">
      <div><span className="eyebrow">OWNER WORKSPACE · COMPLIANCE</span><h1>Documents</h1><p>Launch policies, legal drafts and implementation records. These drafts are not approved for publication until the marked details are confirmed and reviewed.</p></div>
      <div className="compliance-heading-mark"><ShieldCheck size={25}/><span>Owner library</span></div>
    </div>
    <div className="compliance-notice" role="note"><FileCheck2 size={18}/><div><strong>Draft status</strong><p>Complete the legal entity, support hours, retention periods and live provider register. Obtain local legal review before treating any policy as final.</p></div></div>
    <div className="compliance-document-grid">
      {documents.map(doc => <article className="compliance-document-card" key={doc.path}>
        <div className="compliance-document-icon"><FileCheck2 size={21}/></div>
        <div className="compliance-document-meta"><span>{doc.category}</span><small>{doc.version}</small></div>
        <h2>{doc.title}</h2><p>{doc.description}</p>
        <div className="compliance-document-actions">
          <button type="button" onClick={() => void downloadDocument(doc.path)}><Download size={15}/> Download document</button>
          <a className="compliance-source-link" href={repo + doc.path} target="_blank" rel="noreferrer" aria-label={'View source for ' + doc.title}><ExternalLink size={14}/></a>
        </div>
      </article>)}
    </div>
    <h2 className="compliance-subheading">Screen-ready legal pages</h2>
    <div className="compliance-html-links">{htmlPages.map(item=><a key={item.title} href={item.url} target="_blank" rel="noreferrer"><FileCheck2 size={16}/>{item.title}<ExternalLink size={14}/></a>)}</div>
    <p className="compliance-footnote">This library is shown inside the authenticated Monitor after administrator and MFA checks. It downloads approved policy files from the public Study Space website repository, so publish the website documents first. Policy files are intended to be public once approved; operational credentials, student records and private audit evidence must never be stored here.</p>
  </section>
}
