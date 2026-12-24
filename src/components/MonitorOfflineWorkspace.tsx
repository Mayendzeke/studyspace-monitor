import { useMemo, useState } from 'react'
import { ArrowLeft, Copy, Download, FileText, Plus, Save, ShieldCheck, Trash2, WifiOff } from 'lucide-react'
import './monitor-offline-workspace.css'
import { OfflineDeviceLockSetup } from './OfflineDeviceLock'

type DraftKind = 'Lesson plan' | 'Content draft' | 'Operations note'
type OfflineDraft = {
  id: string
  title: string
  kind: DraftKind
  body: string
  updatedAt: string
}

const STORAGE_PREFIX = 'studyspace-monitor-offline-drafts-v1:'
function storageKey(ownerId: string) { return STORAGE_PREFIX + encodeURIComponent(ownerId) }
const kindOptions: DraftKind[] = ['Lesson plan', 'Content draft', 'Operations note']

function readDrafts(ownerId: string): OfflineDraft[] {
  if (!ownerId) return []
  try {
    const parsed = JSON.parse(window.localStorage.getItem(storageKey(ownerId)) || '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is OfflineDraft =>
      item && typeof item.id === 'string' && typeof item.title === 'string' &&
      kindOptions.includes(item.kind) && typeof item.body === 'string' &&
      typeof item.updatedAt === 'string'
    )
  } catch {
    return []
  }
}

function createId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'monitor-draft-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9)
}

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function MonitorOfflineWorkspace({
  theme = 'light',
  offline = false,
  onReconnect,
  ownerId,
}: {
  theme?: 'light' | 'dark'
  offline?: boolean
  onReconnect?: () => void
  ownerId: string
}) {
  const [drafts, setDrafts] = useState<OfflineDraft[]>(() => readDrafts(ownerId))
  const [activeId, setActiveId] = useState('')
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<DraftKind>('Lesson plan')
  const [body, setBody] = useState('')
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const visibleDrafts = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return drafts
    return drafts.filter(item => (item.title + ' ' + item.kind + ' ' + item.body).toLowerCase().includes(term))
  }, [drafts, search])

  const selected = drafts.find(item => item.id === activeId) || null

  const startNewDraft = () => {
    setActiveId('')
    setTitle('')
    setKind('Lesson plan')
    setBody('')
    setNotice('')
    setError('')
  }

  const openDraft = (draft: OfflineDraft) => {
    setActiveId(draft.id)
    setTitle(draft.title)
    setKind(draft.kind)
    setBody(draft.body)
    setNotice('')
    setError('')
  }

  const persist = (next: OfflineDraft[]) => {
    try {
      window.localStorage.setItem(storageKey(ownerId), JSON.stringify(next))
      setDrafts(next)
      return true
    } catch {
      setError('This browser could not save the draft. Check device storage or download your existing drafts before continuing.')
      return false
    }
  }

  const saveDraft = () => {
    const cleanTitle = title.trim()
    const cleanBody = body.trim()
    if (!cleanTitle || !cleanBody) {
      setError('Enter a title and some draft content before saving.')
      setNotice('')
      return
    }
    const now = new Date().toISOString()
    const nextDraft: OfflineDraft = {
      id: activeId || createId(),
      title: cleanTitle,
      kind,
      body: cleanBody,
      updatedAt: now,
    }
    const next = activeId
      ? drafts.map(item => item.id === activeId ? nextDraft : item)
      : [nextDraft, ...drafts]
    if (persist(next)) {
      setActiveId(nextDraft.id)
      setNotice('Draft saved on this device. It has not been sent to Study Space or shared with learners.')
      setError('')
    }
  }

  const deleteDraft = () => {
    if (!activeId) return
    const next = drafts.filter(item => item.id !== activeId)
    if (persist(next)) {
      startNewDraft()
      setNotice('Local draft deleted from this device.')
      setError('')
    }
  }

  const exportAll = () => {
    if (!drafts.length) return
    downloadFile(
      'study-space-monitor-offline-drafts.json',
      JSON.stringify({ format: 'studyspace-monitor-offline-drafts-v1', exportedAt: new Date().toISOString(), drafts }, null, 2),
      'application/json'
    )
    setNotice('Offline drafts exported as a JSON backup.')
    setError('')
  }

  const exportCurrent = () => {
    if (!selected) return
    downloadFile(
      selected.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.txt',
      selected.title + '\n' + selected.kind + '\n\n' + selected.body + '\n',
      'text/plain;charset=utf-8'
    )
    setNotice('Current draft downloaded as a text file.')
    setError('')
  }

  const copyCurrent = async () => {
    if (!selected) return
    try {
      await navigator.clipboard.writeText(selected.title + '\n\n' + selected.body)
      setNotice('Current draft copied. Paste it into the relevant Monitor editor when online.')
      setError('')
    } catch {
      setError('Clipboard access is unavailable in this browser. Use Download draft instead.')
      setNotice('')
    }
  }

  return (
    <main className="monitor-offline-workspace" data-theme={theme}>
      <header className="monitor-offline-header">
        <div className="monitor-offline-brand">
          <img src={import.meta.env.BASE_URL + 'favicon.svg'} alt="Study Space" />
          <div><span>STUDY SPACE</span><strong>MONITOR · OFFLINE WORKSPACE</strong></div>
        </div>
        <div className={'monitor-offline-status' + (offline ? ' is-offline' : '')}>
          {offline ? <WifiOff size={15} /> : <ShieldCheck size={15} />}
          <span>{offline ? 'Offline mode' : 'Saved locally on this device'}</span>
        </div>
      </header>
      <section className="monitor-offline-intro">
        <div>
          <span className="monitor-offline-eyebrow">LOCAL DRAFT SPACE</span>
          <h1>{offline ? 'Monitor Offline Workbench' : 'Offline Workbench'}</h1>
          <p>Prepare lesson plans, content drafts and operational notes while disconnected. Your drafts stay on this device until you copy or export them.</p>
        </div>
        {offline && onReconnect && <button type="button" className="monitor-offline-reconnect" onClick={onReconnect}><ArrowLeft size={16} /> Recheck connection</button>}
      </section>
      <div className="monitor-offline-safety" role="note">
        <ShieldCheck size={18} />
        <span><strong>Local-only storage.</strong> Do not enter learner names, contact details, passwords, payment information or confidential student records here. This workspace does not sync to the cloud and does not bypass Monitor sign-in or MFA.</span>
      </div>
      {!offline && ownerId && <OfflineDeviceLockSetup appId="monitor" userId={ownerId} displayName="Mr Zwane" theme={theme} />}
      <div className="monitor-offline-layout">
        <aside className="monitor-offline-list">
          <div className="monitor-offline-list-heading">
            <div><strong>Your drafts</strong><span>{drafts.length} saved on this device</span></div>
            <button type="button" onClick={startNewDraft} aria-label="Create new offline draft" title="Create new draft"><Plus size={17} /></button>
          </div>
          <label className="monitor-offline-search">
            <span>Search drafts</span>
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search title or content" />
          </label>
          <div className="monitor-offline-draft-list">
            {visibleDrafts.length ? visibleDrafts.map(item => (
              <button type="button" key={item.id} className={'monitor-offline-draft-item' + (item.id === activeId ? ' active' : '')} onClick={() => openDraft(item)}>
                <FileText size={16} />
                <span><strong>{item.title}</strong><small>{item.kind} · {new Date(item.updatedAt).toLocaleDateString()}</small></span>
              </button>
            )) : <p className="monitor-offline-empty">{drafts.length ? 'No drafts match your search.' : 'No offline drafts yet. Create one to get started.'}</p>}
          </div>
          <button type="button" className="monitor-offline-export-all" disabled={!drafts.length} onClick={exportAll}><Download size={15} /> Download all drafts</button>
        </aside>
        <section className="monitor-offline-editor">
          <div className="monitor-offline-editor-heading">
            <div><span>LOCAL EDITOR</span><strong>{activeId ? 'Edit saved draft' : 'New draft'}</strong></div>
            {activeId && <button type="button" className="monitor-offline-delete" onClick={deleteDraft}><Trash2 size={15} /> Delete draft</button>}
          </div>
          {error && <p className="monitor-offline-message is-error" role="alert">{error}</p>}
          {notice && <p className="monitor-offline-message is-notice" role="status">{notice}</p>}
          <label><span>Draft title</span><input value={title} onChange={event => setTitle(event.target.value)} maxLength={120} placeholder="e.g. Form 4 Mathematics revision lesson" /></label>
          <label><span>Draft type</span><select value={kind} onChange={event => setKind(event.target.value as DraftKind)}>{kindOptions.map(option => <option key={option} value={option}>{option}</option>)}</select></label>
          <label className="monitor-offline-body-field"><span>Draft content</span><textarea value={body} onChange={event => setBody(event.target.value)} rows={14} placeholder="Write a lesson outline, content draft or operational note. Keep confidential learner information out of local drafts." /></label>
          <div className="monitor-offline-editor-actions">
            <button type="button" className="monitor-offline-save" onClick={saveDraft}><Save size={16} /> Save draft</button>
            <button type="button" className="monitor-offline-secondary" disabled={!selected} onClick={exportCurrent}><Download size={15} /> Download draft</button>
            <button type="button" className="monitor-offline-secondary" disabled={!selected} onClick={() => void copyCurrent()}><Copy size={15} /> Copy draft</button>
            <button type="button" className="monitor-offline-secondary" onClick={startNewDraft}><Plus size={15} /> New draft</button>
          </div>
          <p className="monitor-offline-footnote">When connected again, sign in and complete MFA to return to live Monitor. Copy or download a local draft, then paste it into the appropriate online workspace and publish it there.</p>
        </section>
      </div>
    </main>
  )
}
