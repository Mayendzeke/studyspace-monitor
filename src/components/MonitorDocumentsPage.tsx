import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Download, Eye, FileText, RefreshCw, Search, ShieldCheck } from 'lucide-react'
import { supabase } from '../lib/supabase'

type MonitorDocument = {
  id: string
  title: string
  description: string
  category: string
  version_label: string
  file_name: string
  mime_type: string
  status: 'draft' | 'unverified' | 'template'
  body: string
  sort_order: number
}

const statusLabels: Record<MonitorDocument['status'], string> = {
  draft: 'Draft — legal review required',
  unverified: 'Unverified — owner evidence required',
  template: 'Blank template',
}

function documentBodyForDownload(document: MonitorDocument) {
  if (document.status === 'template' || document.mime_type.includes('csv')) return document.body
  const banner = document.status === 'draft'
    ? '> DOCUMENT STATUS: DRAFT — LEGAL REVIEW REQUIRED. This is an internal working copy, not an approved or operative policy. Obtain local Eswatini legal review and confirm all marked details before publication.\n\n'
    : '> DOCUMENT STATUS: UNVERIFIED — OWNER EVIDENCE REQUIRED. This is an internal working copy and must not be treated as verified operational evidence.\n\n'
  return document.body.startsWith('> DOCUMENT STATUS:') ? document.body : banner + document.body
}

export default function MonitorDocumentsPage() {
  const [documents, setDocuments] = useState<MonitorDocument[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDocuments = async () => {
    if (!supabase) {
      setError('Monitor database access is not configured.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const { data, error: queryError } = await supabase
        .from('studyspace_monitor_documents')
        .select('id,title,description,category,version_label,file_name,mime_type,status,body,sort_order')
        .order('sort_order', { ascending: true })
        .order('title', { ascending: true })
      if (queryError) {
        setError('The private document library could not be loaded. Refresh the page or retry the request.')
        setDocuments([])
        return
      }
      const rows = (data || []) as MonitorDocument[]
      setDocuments(rows)
      setSelectedId(current => rows.some(document => document.id === current) ? current : rows[0]?.id || '')
    } catch {
      setError('The private document library could not be loaded. Check your connection and retry the request.')
      setDocuments([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadDocuments() }, [])

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(documents.map(document => document.category))).sort()],
    [documents],
  )
  const visibleDocuments = useMemo(() => {
    const term = search.trim().toLowerCase()
    return documents.filter(document =>
      (category === 'All' || document.category === category) &&
      (!term || [document.title, document.description, document.category, document.file_name].join(' ').toLowerCase().includes(term)),
    )
  }, [documents, category, search])
  const selectedDocument = visibleDocuments.find(document => document.id === selectedId) || visibleDocuments[0] || null

  const downloadDocument = (document: MonitorDocument) => {
    const blob = new Blob([documentBodyForDownload(document)], { type: document.mime_type + ';charset=utf-8' })
    const objectUrl = URL.createObjectURL(blob)
    const anchor = window.document.createElement('a')
    anchor.href = objectUrl
    anchor.download = document.file_name
    window.document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
  }

  return <section className="monitor-documents-page">
    <header className="monitor-documents-heading">
      <div>
        <span className="eyebrow">FOUNDER WORKSPACE · GOVERNANCE</span>
        <h1>Documents</h1>
        <p>Private working library for launch policies, legal drafts and operational evidence.</p>
      </div>
      <div className="monitor-documents-private-label"><ShieldCheck size={18}/><span>Founder-only · MFA protected</span></div>
    </header>

    <div className="monitor-documents-notice" role="note">
      <AlertTriangle size={19}/>
      <div><strong>Working documents — not approval or legal advice</strong>
        <p>Customer-facing legal policies remain drafts until owner details, providers, retention and children's-data controls are confirmed and an Eswatini-qualified legal professional has reviewed them. Unverified registers are not evidence of completed controls.</p>
      </div>
    </div>

    <div className="monitor-documents-toolbar">
      <label className="monitor-documents-search"><Search size={17}/><span className="sr-only">Search documents</span>
        <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search documents…" />
      </label>
      <label className="monitor-documents-category"><span className="sr-only">Filter by category</span>
        <select value={category} onChange={event => setCategory(event.target.value)} aria-label="Filter by category">
          {categories.map(value => <option key={value} value={value}>{value === 'All' ? 'All categories' : value}</option>)}
        </select>
      </label>
      <button type="button" className="subtle-button monitor-documents-refresh" onClick={() => void loadDocuments()} disabled={loading}>
        <RefreshCw size={16}/> Refresh
      </button>
    </div>

    {loading && <div className="monitor-documents-state" role="status">Loading private documents…</div>}
    {!loading && error && <div className="monitor-documents-state is-error" role="alert"><strong>Documents unavailable</strong><p>{error}</p><button type="button" className="primary-button" onClick={() => void loadDocuments()}>Try again</button></div>}
    {!loading && !error && documents.length === 0 && <div className="monitor-documents-state"><FileText size={28}/><strong>No documents have been added yet</strong><p>The private library is ready for approved owner working copies.</p></div>}
    {!loading && !error && documents.length > 0 && visibleDocuments.length === 0 && <div className="monitor-documents-state"><Search size={25}/><strong>No matching documents</strong><p>Clear the search or choose another category.</p></div>}

    {!loading && !error && visibleDocuments.length > 0 && <div className="monitor-documents-layout">
      <div className="monitor-documents-grid" aria-label="Documents">
        {visibleDocuments.map(document => <article className={'monitor-document-card' + (selectedDocument?.id === document.id ? ' is-selected' : '')} key={document.id}>
          <div className="monitor-document-card-top"><span className="monitor-document-icon"><FileText size={20}/></span><span className={'monitor-document-status status-' + document.status}>{statusLabels[document.status]}</span></div>
          <div className="monitor-document-meta"><span>{document.category}</span><small>{document.version_label}</small></div>
          <h2>{document.title}</h2>
          <p>{document.description}</p>
          <div className="monitor-document-actions">
            <button type="button" onClick={() => setSelectedId(document.id)} aria-pressed={selectedDocument?.id === document.id}><Eye size={15}/> Preview</button>
            <button type="button" onClick={() => downloadDocument(document)}><Download size={15}/> Download</button>
          </div>
        </article>)}
      </div>
      {selectedDocument && <aside className="monitor-document-preview" aria-label={'Preview: ' + selectedDocument.title}>
        <div className="monitor-document-preview-heading"><div><span className="eyebrow">DOCUMENT PREVIEW</span><h2>{selectedDocument.title}</h2><span className={'monitor-document-status status-' + selectedDocument.status}>{statusLabels[selectedDocument.status]}</span></div>
          <button type="button" className="primary-button" onClick={() => downloadDocument(selectedDocument)}><Download size={15}/> Download</button>
        </div>
        <pre>{documentBodyForDownload(selectedDocument)}</pre>
      </aside>}
    </div>}
    <p className="monitor-documents-footnote">Do not add learner records, completed privacy requests, passwords, API keys, payment credentials or confidential evidence to this library. It contains working copies only; public policy pages and operative Terms remain unchanged.</p>
  </section>
}
