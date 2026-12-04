import { useCallback, useEffect, useState } from 'react'
import { Activity, AlertTriangle, CheckCircle2, Clock3, Database, RefreshCw, ShieldCheck, Server, Workflow } from 'lucide-react'
import { supabase } from '../lib/supabase'

type Probe = { label: string; detail: string; status: 'available' | 'blocked' | 'error' }

const pendingIntegrations = [
  { name: 'Security Operations Center', detail: 'Security event ingestion, threat rules, incident workflow and device trust are not yet connected.' },
  { name: 'Infrastructure telemetry', detail: 'Host, container, network and resource metrics require a verified telemetry source.' },
  { name: 'Deployment operations', detail: 'Release approvals, deployment history and rollback controls require a verified deployment integration.' },
  { name: 'AI Health Center', detail: 'Provider health, latency, fallback and usage metrics require server-side event instrumentation.' },
  { name: 'Business intelligence', detail: 'Verified revenue, retention and growth reporting requires governed reporting views.' },
  { name: 'Finance and HR', detail: 'Finance and workforce modules require their own data model and strict department policies.' },
  { name: 'Backups and recovery', detail: 'Backup verification and restore drills require an approved backup integration.' },
  { name: 'API and database explorers', detail: 'Diagnostic access must be read-only by default and separately permissioned before it is exposed.' },
]

export default function OperationsCenterPage() {
  const [probes, setProbes] = useState<Probe[]>([])
  const [loading, setLoading] = useState(true)
  const [checkedAt, setCheckedAt] = useState<string | null>(null)
  const [error, setError] = useState('')

  const runChecks = useCallback(async () => {
    if (!supabase) {
      setError('The shared Study Space backend is not configured.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    const checks = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'learner'),
      supabase.from('study_sessions').select('id', { count: 'exact', head: true }),
      supabase.from('audit_events').select('id', { count: 'exact', head: true }),
      supabase.from('student_timetable_entries').select('id', { count: 'exact', head: true }),
      supabase.from('exercise_assignments').select('id', { count: 'exact', head: true }),
      supabase.from('main_roles').select('id', { count: 'exact', head: true }),
      supabase.from('main_permissions').select('id', { count: 'exact', head: true }),
    ])
    const labels = ['Learner profile records', 'Study session records', 'Audit event records', 'Timetable records', 'Homework assignment records', 'Registered access roles', 'Defined access permissions']
    const next = checks.map((result, index): Probe => ({
      label: labels[index],
      detail: result.error ? result.error.message : String(result.count ?? 0) + ' record(s) readable by this Founder session',
      status: result.error ? 'error' : 'available',
    }))
    setProbes(next)
    if (next.every(item => item.status === 'error')) setError('No operational data checks succeeded. Review the shared backend connection and database policies.')
    setCheckedAt(new Date().toISOString())
    setLoading(false)
  }, [])

  useEffect(() => { void runChecks() }, [runChecks])

  const available = probes.filter(item => item.status === 'available').length
  const failed = probes.filter(item => item.status === 'error').length

  return <div className="subpage operations-center-page">
    <div className="welcome-row">
      <div>
        <div className="eyebrow"><Activity size={14}/> FOUNDER WORKSPACE · OPERATIONS</div>
        <h1>Operations <span>Center.</span></h1>
        <p className="page-subtitle">A read-only operational view of the existing Study Space platform. Counts below come from live database checks; integrations not yet connected are labelled clearly.</p>
      </div>
      <button className="primary-button" type="button" onClick={() => void runChecks()} disabled={loading}><RefreshCw size={15}/>{loading ? 'Checking…' : 'Run checks'}</button>
    </div>

    <section className="stats-grid" aria-label="Operational check summary">
      <article className="stat-card"><div className="stat-top"><span>Database checks available</span><span className="stat-icon"><Database size={18}/></span></div><div className="stat-value">{loading ? '…' : available}</div><div className="stat-detail">Of {probes.length || 7} read-only checks</div></article>
      <article className="stat-card"><div className="stat-top"><span>Checks with errors</span><span className="stat-icon"><AlertTriangle size={18}/></span></div><div className="stat-value">{loading ? '…' : failed}</div><div className="stat-detail">Requires investigation</div></article>
      <article className="stat-card"><div className="stat-top"><span>Enterprise integrations pending</span><span className="stat-icon"><Workflow size={18}/></span></div><div className="stat-value">{pendingIntegrations.length}</div><div className="stat-detail">Not represented as live services</div></article>
      <article className="stat-card"><div className="stat-top"><span>Last checked</span><span className="stat-icon"><Clock3 size={18}/></span></div><div className="stat-value operations-time-value">{checkedAt ? new Date(checkedAt).toLocaleTimeString() : '—'}</div><div className="stat-detail">{checkedAt ? new Date(checkedAt).toLocaleDateString() : 'No completed check yet'}</div></article>
    </section>

    {error && <p className="inline-message error-message" role="alert">{error}</p>}

    <section className="panel operations-probes-panel">
      <div className="panel-heading"><div><h2>Shared platform data probes</h2><p>Read-only checks against the current Study Space database. A successful query confirms access to that data surface, not full service uptime.</p></div><Server size={19}/></div>
      {loading && probes.length === 0 ? <div className="classroom-empty">Running read-only operational checks…</div> : <div className="operations-probe-grid">{probes.map(probe => <article className="operations-probe" key={probe.label}>
        <span className={'operations-probe-status ' + probe.status}>{probe.status === 'available' ? <CheckCircle2 size={15}/> : <AlertTriangle size={15}/>}</span>
        <div><strong>{probe.label}</strong><small>{probe.status === 'available' ? 'Query succeeded' : 'Query failed'}</small><p>{probe.detail}</p></div>
      </article>)}</div>}
      <div className="operations-footnote"><ShieldCheck size={15}/> This workspace does not expose secrets, mutate records or bypass Row Level Security.</div>
    </section>

    <section className="panel operations-integrations-panel">
      <div className="panel-heading"><div><h2>Enterprise operations modules</h2><p>These are part of the approved Monitor build scope. Each becomes active only after its data source and backend authorization are implemented.</p></div><Workflow size={19}/></div>
      <div className="operations-integration-grid">{pendingIntegrations.map(item => <article className="operations-integration" key={item.name}>
        <span className="operations-integration-status">Integration pending</span>
        <strong>{item.name}</strong>
        <p>{item.detail}</p>
      </article>)}</div>
    </section>
  </div>
}
