import { Download, ExternalLink, FileCheck2, ShieldCheck } from 'lucide-react'

const privateRepo = 'https://github.com/Mayendzeke/studyspace-monitor/blob/main/'
const privateRaw = 'https://github.com/Mayendzeke/studyspace-monitor/raw/refs/heads/main/'
const publicSite = 'https://mayendzeke.github.io/studyspace-website/'

function openPrivateDocument(path: string) {
  window.open(privateRaw + path, '_blank', 'noopener,noreferrer')
}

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
  { title: 'Privacy Policy — screen version', url: publicSite + 'privacy.html' },
  { title: 'Terms of Service — screen version', url: publicSite + 'terms.html' },
  { title: 'Refund Policy — screen version', url: publicSite + 'refunds.html' },
  { title: 'Cookie Policy — screen version', url: publicSite + 'cookies.html' },
  { title: 'Business Details — screen version', url: publicSite + 'business.html' },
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
          <button type="button" onClick={() => openPrivateDocument(doc.path)}><Download size={15}/> Download private document</button>
          <a className="compliance-source-link" href={privateRepo + doc.path} target="_blank" rel="noreferrer" aria-label={'View source for ' + doc.title}><ExternalLink size={14}/></a>
        </div>
      </article>)}
    </div>
    <h2 className="compliance-subheading">Screen-ready legal pages</h2>
    <div className="compliance-html-links">{htmlPages.map(item=><a key={item.title} href={item.url} target="_blank" rel="noreferrer"><FileCheck2 size={16}/>{item.title}<ExternalLink size={14}/></a>)}</div>
    <p className="compliance-footnote">This library is shown inside the authenticated Monitor after administrator and MFA checks. Internal working documents open from the private Study Space Monitor repository and require the owner’s GitHub repository access; use the GitHub file page to view or download them. Screen-ready public policy pages open on the Study Space website. Publish the website PR before relying on those public links. Never store student records, passwords, API keys, payment credentials or completed privacy-request records in this document library.</p>
  </section>
}
