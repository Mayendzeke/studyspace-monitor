import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity, AlertTriangle, BarChart3, Brain, CheckCircle2, Clock3, Cloud,
  Database, GitBranch, HeartPulse, LockKeyhole, Plus, RefreshCw, Server,
  ShieldAlert, ShieldCheck, Users, Wallet, Workflow, X,
} from 'lucide-react'
import { supabase } from '../lib/supabase'

type ModuleKey = 'security' | 'telemetry' | 'infrastructure' | 'ai' | 'analytics' | 'finance' | 'hr' | 'deployments' | 'recovery' | 'integrations'
type ModuleAccess = { view: boolean; manage: boolean }
type OperationRecord = {
  id: string
  module: ModuleKey
  record_type: string
  title: string
  description: string
  status: string
  severity: string
  source: string
  external_ref: string | null
  occurred_at: string
  created_at: string
}
type GitHubRun = {
  id: number
  name: string
  display_title: string
  status: string
  conclusion: string | null
  html_url: string
  run_started_at: string
  head_branch: string
  head_sha: string
}

const modules: {
  key: ModuleKey
  title: string
  short: string
  description: string
  viewPermission: string
  managePermission: string
  icon: typeof Activity
}[] = [
  { key: 'security', title: 'Security Operations Center', short: 'SOC', description: 'Security events, incident handling, control evidence and response notes.', viewPermission: 'security.view', managePermission: 'security.manage', icon: ShieldAlert },
  { key: 'telemetry', title: 'Application & server telemetry', short: 'Telemetry', description: 'Application errors, service signals, latency observations and server-side event records.', viewPermission: 'telemetry.view', managePermission: 'infrastructure.manage', icon: Activity },
  { key: 'infrastructure', title: 'Infrastructure operations', short: 'Infrastructure', description: 'Database, storage, capacity, availability and infrastructure operations.', viewPermission: 'infrastructure.view', managePermission: 'infrastructure.manage', icon: Server },
  { key: 'ai', title: 'AI Health Center', short: 'AI Health', description: 'Model availability, latency, usage, fallback and quality observations.', viewPermission: 'ai.view', managePermission: 'ai.manage', icon: Brain },
  { key: 'analytics', title: 'Business intelligence', short: 'BI', description: 'Governed business indicators, reporting notes and analysis workflows.', viewPermission: 'analytics.view', managePermission: 'analytics.manage', icon: BarChart3 },
  { key: 'finance', title: 'Finance operations', short: 'Finance', description: 'Finance workflow records and operational follow-ups. Financial source systems are not assumed connected.', viewPermission: 'finance.view', managePermission: 'finance.manage', icon: Wallet },
  { key: 'hr', title: 'Human resources', short: 'HR', description: 'Workforce administration records and HR workflow follow-ups.', viewPermission: 'hr.view', managePermission: 'hr.manage', icon: Users },
  { key: 'deployments', title: 'Deployment management', short: 'Releases', description: 'Live public GitHub Actions status plus release notes and deployment records.', viewPermission: 'deployments.view', managePermission: 'deployments.manage', icon: GitBranch },
  { key: 'recovery', title: 'Backup & disaster recovery', short: 'Recovery', description: 'Backup evidence, recovery plans, restore exercises and follow-up actions.', viewPermission: 'recovery.view', managePermission: 'backups.manage', icon: Cloud },
  { key: 'integrations', title: 'Integration registry', short: 'Integrations', description: 'Approved integration inventory and operator-reported connection status.', viewPermission: 'integrations.view', managePermission: 'integrations.manage', icon: Workflow },
]

const statusOptions = ['open', 'investigating', 'in_progress', 'resolved', 'closed', 'healthy', 'degraded', 'failed', 'planned', 'completed']
const severityOptions = ['info', 'low', 'medium', 'high', 'critical']

export default function OperationsCenterPage() {
  const [permissions, setPermissions] = useState<Record<string, ModuleAccess>>({})
  const [records, setRecords] = useState<OperationRecord[]>([])
  const [auditEvents, setAuditEvents] = useState<{ id: number; event_type: string; created_at: string }[]>([])
  const [githubRuns, setGithubRuns] = useState<GitHubRun[]>([])
  const [selectedModule, setSelectedModule] = useState<ModuleKey>('security')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [checkedAt, setCheckedAt] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState('open')
  const [severity, setSeverity] = useState('medium')

  const refresh = useCallback(async () => {
    if (!supabase) {
      setError('The shared Study Space backend is not configured.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const permissionResults = await Promise.all(modules.map(async item => {
        const [viewResult, manageResult] = await Promise.all([
          supabase!.rpc('main_has_permission', { required_permission: item.viewPermission }),
          supabase!.rpc('main_has_permission', { required_permission: item.managePermission }),
        ])
        return [item.key, { view: !viewResult.error && viewResult.data === true, manage: !manageResult.error && manageResult.data === true }] as const
      }))
      const nextPermissions = Object.fromEntries(permissionResults) as Record<string, ModuleAccess>
      setPermissions(nextPermissions)
      const allowedKeys = modules.filter(item => nextPermissions[item.key]?.view).map(item => item.key)
      if (allowedKeys.length) {
        const { data, error: recordsError } = await supabase.from('monitor_operations_records')
          .select('id,module,record_type,title,description,status,severity,source,external_ref,occurred_at,created_at')
          .in('module', allowedKeys).order('occurred_at', { ascending: false }).limit(150)
        if (recordsError) throw recordsError
        setRecords((data ?? []) as OperationRecord[])
      } else {
        setRecords([])
      }
      const { data: founderData } = await supabase.rpc('main_is_founder')
      if (founderData === true) {
        const { data: events } = await supabase.from('audit_events').select('id,event_type,created_at').order('created_at', { ascending: false }).limit(20)
        setAuditEvents((events ?? []) as { id: number; event_type: string; created_at: string }[])
      } else {
        setAuditEvents([])
      }
      setCheckedAt(new Date().toISOString())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The Operations Center could not refresh its data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  const visibleModules = useMemo(() => modules.filter(item => permissions[item.key]?.view), [permissions])
  useEffect(() => {
    if (visibleModules.length && !visibleModules.some(item => item.key === selectedModule)) setSelectedModule(visibleModules[0].key)
  }, [visibleModules, selectedModule])

  useEffect(() => {
    if (selectedModule !== 'deployments') return
    let active = true
    fetch('https://api.github.com/repos/Mayendzeke/studyspace-monitor/actions/runs?per_page=8', { headers: { Accept: 'application/vnd.github+json' } })
      .then(response => {
        if (!response.ok) throw new Error('GitHub Actions status is temporarily unavailable.')
        return response.json()
      })
      .then(payload => {
        if (active) setGithubRuns((payload.workflow_runs ?? []) as GitHubRun[])
      })
      .catch(() => { if (active) setGithubRuns([]) })
    return () => { active = false }
  }, [selectedModule])

  const selected = visibleModules.find(item => item.key === selectedModule)
  const selectedRecords = records.filter(item => item.module === selectedModule)
  const openItems = records.filter(item => ['open', 'investigating', 'in_progress', 'degraded', 'failed'].includes(item.status)).length
  const criticalItems = records.filter(item => item.severity === 'critical').length
  const canManage = Boolean(permissions[selectedModule]?.manage)

  const saveRecord = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!supabase || !selected || !canManage || !title.trim()) return
    setSaving(true)
    setError('')
    try {
      const { data: userResult, error: userError } = await supabase.auth.getUser()
      if (userError || !userResult.user) throw userError ?? new Error('Your signed-in account could not be verified.')
      const { error: insertError } = await supabase.from('monitor_operations_records').insert({
        module: selectedModule,
        record_type: selectedModule === 'security' ? 'incident' : selectedModule === 'deployments' ? 'release_note' : 'operational_record',
        title: title.trim(),
        description: description.trim(),
        status,
        severity,
        source: 'monitor',
        created_by: userResult.user.id,
        updated_by: userResult.user.id,
      })
      if (insertError) throw insertError
      setTitle('')
      setDescription('')
      setStatus('open')
      setSeverity('medium')
      setShowForm(false)
      await refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The record could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  if (!visibleModules.length && !loading) {
    return <div className="subpage operations-center-page"><section className="panel operations-empty-state"><ShieldCheck size={30}/><h1>Department access is not active</h1><p>Your account is signed in, but it has no active Operations Center module permissions. Contact the Founder to assign the correct department role.</p></section></div>
  }

  return <div className="subpage operations-center-page">
    <div className="welcome-row">
      <div>
        <div className="eyebrow"><Activity size={14}/> FOUNDER-LED ENTERPRISE OPERATIONS</div>
        <h1>Operations <span>Center.</span></h1>
        <p className="page-subtitle">One operational control plane for Study Space. Module access and record changes are enforced by PostgreSQL permissions and Row Level Security.</p>
      </div>
      <button className="primary-button" type="button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={15}/>{loading ? 'Refreshing…' : 'Refresh control plane'}</button>
    </div>

    <section className="operations-kpi-grid" aria-label="Operations summary">
      <article className="operations-kpi"><span>Accessible modules</span><strong>{loading ? '…' : visibleModules.length}</strong><small>Permission-checked workspaces</small></article>
      <article className="operations-kpi"><span>Operational records</span><strong>{loading ? '…' : records.length}</strong><small>Stored in the shared database</small></article>
      <article className="operations-kpi"><span>Open follow-ups</span><strong>{loading ? '…' : openItems}</strong><small>Open, investigating, degraded or failed</small></article>
      <article className="operations-kpi"><span>Critical records</span><strong>{loading ? '…' : criticalItems}</strong><small>Requires review</small></article>
    </section>

    {error && <p className="inline-message error-message" role="alert">{error}</p>}

    <section className="operations-module-shell">
      <div className="operations-module-heading">
        <div><span className="eyebrow">DEPARTMENT WORKSPACES</span><h2>Enterprise control modules</h2><p>Only modules granted to the signed-in account appear here. Founder access spans the full platform.</p></div>
        <span className="operations-refresh-time"><Clock3 size={13}/>{checkedAt ? 'Checked ' + new Date(checkedAt).toLocaleTimeString() : 'Awaiting first check'}</span>
      </div>
      <div className="operations-module-tabs" role="tablist" aria-label="Enterprise operations modules">
        {visibleModules.map(item => {
          const Icon = item.icon
          return <button type="button" role="tab" aria-selected={selectedModule === item.key} className={selectedModule === item.key ? 'active' : ''} key={item.key} onClick={() => setSelectedModule(item.key)}><Icon size={16}/><span>{item.short}</span></button>
        })}
      </div>
      {selected && <section className="operations-workspace" aria-label={selected.title}>
        <div className="operations-workspace-head">
          <div><span className="eyebrow">{selected.short.toUpperCase()} WORKSPACE</span><h2>{selected.title}</h2><p>{selected.description}</p></div>
          <div className="operations-workspace-actions">
            {canManage && <button className="primary-button" type="button" onClick={() => setShowForm(value => !value)}><Plus size={15}/>{showForm ? 'Close form' : 'Add record'}</button>}
            <span className={canManage ? 'operations-access-pill manage' : 'operations-access-pill'}>{canManage ? 'View + manage' : 'Read only'}</span>
          </div>
        </div>

        {showForm && canManage && <form className="operations-record-form" onSubmit={saveRecord}>
          <div className="operations-form-title"><strong>Create {selected.short.toLowerCase()} record</strong><button type="button" className="icon-button" aria-label="Close form" onClick={() => setShowForm(false)}><X size={16}/></button></div>
          <label>Title<input required maxLength={180} value={title} onChange={event => setTitle(event.target.value)} placeholder="Short operational record title"/></label>
          <label>Description<textarea maxLength={5000} rows={3} value={description} onChange={event => setDescription(event.target.value)} placeholder="Context, impact, action taken or next step"/></label>
          <div className="operations-form-row"><label>Status<select value={status} onChange={event => setStatus(event.target.value)}>{statusOptions.map(option => <option key={option} value={option}>{option.replaceAll('_',' ')}</option>)}</select></label><label>Severity<select value={severity} onChange={event => setSeverity(event.target.value)}>{severityOptions.map(option => <option key={option} value={option}>{option}</option>)}</select></label></div>
          <div className="operations-form-footer"><span>Changes are permission-checked and recorded in the audit trail.</span><button className="primary-button" type="submit" disabled={saving || !title.trim()}>{saving ? 'Saving…' : 'Save record'}</button></div>
        </form>}

        {selectedModule === 'deployments' && <section className="operations-live-source">
          <div className="operations-live-source-heading"><GitBranch size={17}/><div><strong>GitHub Actions · Study Space Monitor</strong><small>Live public workflow status from the repository API</small></div><a href="https://github.com/Mayendzeke/studyspace-monitor/actions" target="_blank" rel="noreferrer">Open Actions</a></div>
          {githubRuns.length ? <div className="operations-run-list">{githubRuns.map(run => <article key={run.id}><span className={'operations-run-state ' + (run.conclusion || run.status)}>{run.conclusion || run.status}</span><div><strong>{run.display_title || run.name}</strong><small>{run.head_branch} · {run.head_sha.slice(0,7)} · {new Date(run.run_started_at).toLocaleString()}</small></div><a href={run.html_url} target="_blank" rel="noreferrer">Details</a></article>)}</div> : <p className="operations-source-note">No workflow runs were returned. The GitHub source may be rate-limited or temporarily unavailable.</p>}
        </section>}

        {selectedModule === 'security' && auditEvents.length > 0 && <section className="operations-live-source">
          <div className="operations-live-source-heading"><LockKeyhole size={17}/><div><strong>Study Space platform audit feed</strong><small>Latest events from the existing shared audit table</small></div></div>
          <div className="operations-audit-list">{auditEvents.slice(0,8).map(event => <article key={event.id}><span><ShieldAlert size={14}/></span><strong>{event.event_type.replaceAll('_',' ')}</strong><time>{new Date(event.created_at).toLocaleString()}</time></article>)}</div>
        </section>}

        {selectedModule === 'telemetry' && <div className="operations-source-boundary"><HeartPulse size={18}/><p><strong>Telemetry boundary:</strong> this workspace stores verified operational observations. Host CPU, memory, network and application traces are not fabricated; they require an authenticated server-side collector before they can be shown as live metrics.</p></div>}
        {selectedModule === 'infrastructure' && <div className="operations-source-boundary"><Database size={18}/><p><strong>Infrastructure boundary:</strong> database reachability is confirmed by this live session. Provider-level host metrics and storage capacity are shown only when a verified telemetry source is connected.</p></div>}
        {selectedModule === 'ai' && <div className="operations-source-boundary"><Brain size={18}/><p><strong>AI health boundary:</strong> provider status, token usage, latency and fallback rates require server-side instrumentation. Use records below for incidents and verified observations until that feed is connected.</p></div>}
        {selectedModule === 'analytics' && <div className="operations-source-boundary"><BarChart3 size={18}/><p><strong>Governed reporting:</strong> this workspace currently tracks analysis records. Financial and learner KPIs must come from approved aggregate views, not guessed or client-calculated totals.</p></div>}
        {selectedModule === 'finance' && <div className="operations-source-boundary"><Wallet size={18}/><p><strong>Finance controls:</strong> department-only record access is enforced. No bank, mobile-money or accounting provider is represented as connected without a verified integration.</p></div>}
        {selectedModule === 'hr' && <div className="operations-source-boundary"><Users size={18}/><p><strong>HR controls:</strong> access is restricted to HR permissions. Employee personal records and payroll data should be added only through a dedicated, field-level protected HR workflow.</p></div>}
        {selectedModule === 'recovery' && <div className="operations-source-boundary"><Cloud size={18}/><p><strong>Recovery evidence:</strong> plans, restore exercises and backup checks can be recorded here. A successful backup or restore is never inferred from a schedule alone.</p></div>}
        {selectedModule === 'integrations' && <div className="operations-source-boundary"><Workflow size={18}/><p><strong>Connection registry:</strong> records document approved systems and operator-reported status. A connector is not considered verified until it has authenticated ingestion and a successful health check.</p></div>}

        <div className="operations-records-heading"><div><h3>{selectedModule === 'security' ? 'Incident & security records' : 'Operational records'}</h3><p>{selectedRecords.length} record(s) visible under your permissions</p></div>{loading && <span>Refreshing…</span>}</div>
        {selectedRecords.length ? <div className="operations-record-list">{selectedRecords.map(record => <article key={record.id}>
          <span className={'operations-record-severity ' + record.severity}>{record.severity}</span>
          <div className="operations-record-content"><strong>{record.title}</strong><p>{record.description || 'No additional description recorded.'}</p><small>{record.status.replaceAll('_',' ')} · {record.source} · {new Date(record.occurred_at).toLocaleString()}</small></div>
          {record.external_ref && <a href={record.external_ref.startsWith('https://') ? record.external_ref : undefined} target="_blank" rel="noreferrer">Reference</a>}
        </article>)}</div> : <div className="operations-no-records"><CheckCircle2 size={21}/><strong>No records yet</strong><p>There are no records in this module. Add the first one when a verified event, issue or operational action occurs.</p></div>}
      </section>}
    </section>
    <div className="operations-security-footnote"><ShieldCheck size={15}/> Module access is checked by database RPCs and RLS. Record changes create a restricted audit entry; the browser UI is not the security boundary.</div>
  </div>
}
