import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Activity, BarChart3, Brain, CheckCircle2, Clock3, Cloud,
  Database, GitBranch, HeartPulse, LockKeyhole, Plus, RefreshCw, Server,
  ShieldAlert, ShieldCheck, Users, Wallet, Workflow, X, Headset, School,
  FileText, Megaphone, Briefcase, Building2,
} from 'lucide-react'
import { supabase } from '../lib/supabase'

type ModuleKey = 'security' | 'telemetry' | 'reliability' | 'infrastructure' | 'ai' | 'analytics' | 'finance' | 'hr' | 'deployments' | 'recovery' | 'integrations' | 'operations' | 'support' | 'schools' | 'content' | 'growth' | 'commercial'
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
  { key: 'reliability', title: 'Backend reliability', short: 'Reliability', description: 'Real background-job runs, retries, stale work recovery and scheduled HTTP failure incidents.', viewPermission: 'telemetry.view', managePermission: 'infrastructure.manage', icon: HeartPulse },
  { key: 'infrastructure', title: 'Infrastructure operations', short: 'Infrastructure', description: 'Database, storage, capacity, availability and infrastructure operations.', viewPermission: 'infrastructure.view', managePermission: 'infrastructure.manage', icon: Server },
  { key: 'ai', title: 'AI Health Center', short: 'AI Health', description: 'Model availability, latency, usage, fallback and quality observations.', viewPermission: 'ai.view', managePermission: 'ai.manage', icon: Brain },
  { key: 'analytics', title: 'Business intelligence', short: 'BI', description: 'Governed business indicators, reporting notes and analysis workflows.', viewPermission: 'analytics.view', managePermission: 'analytics.manage', icon: BarChart3 },
  { key: 'finance', title: 'Finance operations', short: 'Finance', description: 'Finance workflow records and operational follow-ups. Financial source systems are not assumed connected.', viewPermission: 'finance.view', managePermission: 'finance.manage', icon: Wallet },
  { key: 'hr', title: 'Human resources', short: 'HR', description: 'Workforce administration records and HR workflow follow-ups.', viewPermission: 'hr.view', managePermission: 'hr.manage', icon: Users },
  { key: 'deployments', title: 'Deployment management', short: 'Releases', description: 'Live public GitHub Actions status plus release notes and deployment records.', viewPermission: 'deployments.view', managePermission: 'deployments.manage', icon: GitBranch },
  { key: 'recovery', title: 'Backup & disaster recovery', short: 'Recovery', description: 'Backup evidence, recovery plans, restore exercises and follow-up actions.', viewPermission: 'recovery.view', managePermission: 'backups.manage', icon: Cloud },
  { key: 'integrations', title: 'Integration registry', short: 'Integrations', description: 'Provider connections verified by authenticated API checks; credentials are encrypted in Supabase Vault.', viewPermission: 'integrations.view', managePermission: 'integrations.manage', icon: Workflow },
  { key: 'operations', title: 'Enterprise operations', short: 'Operations', description: 'Cross-functional operating procedures, work items and executive follow-ups.', viewPermission: 'operations.view', managePermission: 'operations.manage', icon: Building2 },
  { key: 'support', title: 'Customer support', short: 'Support', description: 'Support cases, learner issues and service follow-ups.', viewPermission: 'support.view', managePermission: 'support.manage', icon: Headset },
  { key: 'schools', title: 'School success', short: 'Schools', description: 'School onboarding, implementation and learner success work.', viewPermission: 'schools.view', managePermission: 'schools.manage', icon: School },
  { key: 'content', title: 'Content operations', short: 'Content', description: 'Content production, review and publishing workflow records.', viewPermission: 'content.view', managePermission: 'content.manage', icon: FileText },
  { key: 'growth', title: 'Marketing & growth', short: 'Growth', description: 'Campaign, acquisition and growth operations records.', viewPermission: 'growth.view', managePermission: 'growth.manage', icon: Megaphone },
  { key: 'commercial', title: 'Sales & commercial', short: 'Commercial', description: 'Sales pipeline, customer follow-ups and commercial workflow records.', viewPermission: 'commercial.view', managePermission: 'commercial.manage', icon: Briefcase },
]

const statusOptions = ['open', 'investigating', 'in_progress', 'resolved', 'closed', 'planned', 'completed']
const severityOptions = ['info', 'low', 'medium', 'high', 'critical']

export default function OperationsCenterPage() {
  const [permissions, setPermissions] = useState<Record<string, ModuleAccess>>({})
  const [records, setRecords] = useState<OperationRecord[]>([])
  const [auditEvents, setAuditEvents] = useState<{ id: number; event_type: string; created_at: string }[]>([])
  const [isFounder, setIsFounder] = useState(false)
  const [selectedModule, setSelectedModule] = useState<ModuleKey>('security')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [updatingRecordId, setUpdatingRecordId] = useState('')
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
      setIsFounder(founderData === true)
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

  const updateRecordStatus = async (record: OperationRecord) => {
    if (!supabase || !canManage) return
    const nextStatus = ['resolved','closed','completed'].includes(record.status) ? 'open' : 'resolved'
    setUpdatingRecordId(record.id);setError('')
    const {data:userData,error:userError}=await supabase.auth.getUser()
    if(userError||!userData.user){setError(userError?.message||'Signed-in user could not be verified.');setUpdatingRecordId('');return}
    const {error:updateError}=await supabase.from('monitor_operations_records').update({status:nextStatus,updated_by:userData.user.id}).eq('id',record.id).eq('module',selectedModule)
    if(updateError)setError(updateError.message)
    else await refresh()
    setUpdatingRecordId('')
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
            {canManage && selectedModule !== 'integrations' && selectedModule !== 'reliability' && <button className="primary-button" type="button" onClick={() => setShowForm(value => !value)}><Plus size={15}/>{showForm ? 'Close form' : 'Add record'}</button>}
            <span className={canManage ? 'operations-access-pill manage' : 'operations-access-pill'}>{canManage ? 'View + manage' : 'Read only'}</span>
          </div>
        </div>

        {showForm && canManage && selectedModule !== 'integrations' && selectedModule !== 'reliability' && <form className="operations-record-form" onSubmit={saveRecord}>
          <div className="operations-form-title"><strong>Create {selected.short.toLowerCase()} record</strong><button type="button" className="icon-button" aria-label="Close form" onClick={() => setShowForm(false)}><X size={16}/></button></div>
          <label>Title<input required maxLength={180} value={title} onChange={event => setTitle(event.target.value)} placeholder="Short operational record title"/></label>
          <label>Description<textarea maxLength={5000} rows={3} value={description} onChange={event => setDescription(event.target.value)} placeholder="Context, impact, action taken or next step"/></label>
          <div className="operations-form-row"><label>Status<select value={status} onChange={event => setStatus(event.target.value)}>{statusOptions.map(option => <option key={option} value={option}>{option.replaceAll('_',' ')}</option>)}</select></label><label>Severity<select value={severity} onChange={event => setSeverity(event.target.value)}>{severityOptions.map(option => <option key={option} value={option}>{option}</option>)}</select></label></div>
          <div className="operations-form-footer"><span>Changes are permission-checked and recorded in the audit trail.</span><button className="primary-button" type="submit" disabled={saving || !title.trim()}>{saving ? 'Saving…' : 'Save record'}</button></div>
        </form>}

        {selectedModule === 'deployments' && <DeploymentPanel isFounder={isFounder} />}

        {selectedModule === 'security' && auditEvents.length > 0 && <section className="operations-live-source">
          <div className="operations-live-source-heading"><LockKeyhole size={17}/><div><strong>Study Space platform audit feed</strong><small>Latest events from the existing shared audit table</small></div></div>
          <div className="operations-audit-list">{auditEvents.slice(0,8).map(event => <article key={event.id}><span><ShieldAlert size={14}/></span><strong>{event.event_type.replaceAll('_',' ')}</strong><time>{new Date(event.created_at).toLocaleString()}</time></article>)}</div>
        </section>}

        {selectedModule === 'telemetry' && <div className="operations-source-boundary"><HeartPulse size={18}/><p><strong>Live application telemetry:</strong> authenticated Monitor navigation and browser runtime errors are collected below. Host CPU, memory, network and server traces still require a verified server-side collector.</p></div>}
        {selectedModule === 'reliability' && <div className="operations-source-boundary"><HeartPulse size={18}/><p><strong>Reliability model:</strong> the scheduled trigger only claims one work item. Generation continues as a bounded background task; the database lease prevents duplicate claims; failed work is re-queued with exponential backoff; expired chapter checkpoints are recovered without deleting saved sections. The feed below shows actual work and captured HTTP failures.</p></div>}
        {selectedModule === 'infrastructure' && <div className="operations-source-boundary"><Database size={18}/><p><strong>Infrastructure boundary:</strong> database reachability is confirmed by this live session. Provider-level host metrics and storage capacity are shown only when a verified telemetry source is connected.</p></div>}
        {selectedModule === 'ai' && <div className="operations-source-boundary"><Brain size={18}/><p><strong>AI usage:</strong> request volume, provider/purpose distribution and input/output character totals are aggregated from the existing AI usage ledger. Provider uptime, latency and fallback rates require additional server-side probes.</p></div>}
        {selectedModule === 'analytics' && <div className="operations-source-boundary"><BarChart3 size={18}/><p><strong>Governed reporting:</strong> learner totals, recent active learners, study sessions, assessment submissions, AI generation volume and posted finance totals are calculated by a permission-checked database aggregate.</p></div>}
        {selectedModule === 'finance' && <div className="operations-source-boundary"><Wallet size={18}/><p><strong>Finance controls:</strong> the department has a permission-scoped ledger with posted/draft entries and an audit trail. Mobile-money, bank and accounting feeds are not represented as connected.</p></div>}
        {selectedModule === 'hr' && <div className="operations-source-boundary"><Users size={18}/><p><strong>HR controls:</strong> HR can view the staff directory and maintain restricted employment records. Payroll amounts and highly sensitive personnel documents are not stored in this workflow.</p></div>}
        {selectedModule === 'recovery' && <div className="operations-source-boundary"><Cloud size={18}/><p><strong>Recovery evidence:</strong> plans, restore exercises and backup checks can be recorded here. A successful backup or restore is never inferred from a schedule alone.</p></div>}

        {selectedModule === 'infrastructure' && <InfrastructurePanel />}
        {selectedModule === 'telemetry' && <TelemetryPanel />}
        {selectedModule === 'reliability' && <ReliabilityPanel />}
        {selectedModule === 'ai' && <AiHealthPanel canManage={canManage} />}
        {selectedModule === 'analytics' && <BusinessIntelligencePanel />}
        {selectedModule === 'finance' && <FinanceLedgerPanel canManage={canManage} />}
        {selectedModule === 'hr' && <HrStaffPanel canManage={canManage} />}
        {selectedModule === 'integrations' && <IntegrationsPanel isFounder={isFounder} />}
        {selectedModule === 'recovery' && <RecoveryPanel isFounder={isFounder} />}
        {!['integrations','reliability'].includes(selectedModule) && <>
        <div className="operations-records-heading"><div><h3>{selectedModule === 'security' ? 'Incident & security records' : 'Operational records'}</h3><p>{selectedRecords.length} record(s) visible under your permissions</p></div>{loading && <span>Refreshing…</span>}</div>
        {selectedRecords.length ? <div className="operations-record-list">{selectedRecords.map(record => <article key={record.id}>
          <span className={'operations-record-severity ' + record.severity}>{record.severity}</span>
          <div className="operations-record-content"><strong>{record.title}</strong><p>{record.description || 'No additional description recorded.'}</p><small>{record.status.replaceAll('_',' ')} · {record.source} · {new Date(record.occurred_at).toLocaleString()}</small></div>
          {record.external_ref && <a href={record.external_ref.startsWith('https://') ? record.external_ref : undefined} target="_blank" rel="noreferrer">Reference</a>}
          {canManage && <button type="button" className="subtle-button operations-record-action" disabled={updatingRecordId===record.id} onClick={()=>void updateRecordStatus(record)}>{updatingRecordId===record.id?'Saving…':['resolved','closed','completed'].includes(record.status)?'Reopen':'Resolve'}</button>}
        </article>)}</div> : <div className="operations-no-records"><CheckCircle2 size={21}/><strong>No records yet</strong><p>There are no records in this module. Add the first one when a verified event, issue or operational action occurs.</p></div>}
        </>}
      </section>}
    </section>
    <div className="operations-security-footnote"><ShieldCheck size={15}/> Module access is checked by database RPCs and RLS. Record changes create a restricted audit entry; the browser UI is not the security boundary.</div>
  </div>
}




type PlatformJobRun = {
  id:string;job_key:string;status:string;attempt:number;started_at:string;finished_at:string|null;
  duration_ms:number|null;items_claimed:number;items_processed:number;items_failed:number;
  error_code:string|null;error_detail:string|null;details:Record<string,unknown>;
};
type ReliabilityEvent = {
  id:number;event_key:string;job_key:string;event_type:string;severity:string;status:string;
  title:string;detail:string;source:string;http_status:number|null;occurred_at:string;
};
function ReliabilityPanel() {
  const [runs,setRuns]=useState<PlatformJobRun[]>([]);
  const [events,setEvents]=useState<ReliabilityEvent[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const refresh=useCallback(async()=>{
    if(!supabase){setError('The shared Study Space backend is not configured.');setLoading(false);return}
    setLoading(true);setError('');
    try{
      const [runResult,eventResult]=await Promise.all([
        supabase.from('monitor_platform_job_runs')
          .select('id,job_key,status,attempt,started_at,finished_at,duration_ms,items_claimed,items_processed,items_failed,error_code,error_detail,details')
          .order('started_at',{ascending:false}).limit(40),
        supabase.from('monitor_platform_reliability_events')
          .select('id,event_key,job_key,event_type,severity,status,title,detail,source,http_status,occurred_at')
          .order('occurred_at',{ascending:false}).limit(40),
      ]);
      if(runResult.error)throw runResult.error;
      if(eventResult.error)throw eventResult.error;
      setRuns((runResult.data??[]) as PlatformJobRun[]);
      setEvents((eventResult.data??[]) as ReliabilityEvent[]);
    }catch(reason){setError(reason instanceof Error?reason.message:'Reliability history could not be loaded.')}
    finally{setLoading(false)}
  },[]);
  useEffect(()=>{void refresh()},[refresh]);
  const recent=runs.filter(run=>Date.now()-Date.parse(run.started_at)<86_400_000);
  const successful=recent.filter(run=>run.status==='succeeded').length;
  const retrying=recent.filter(run=>run.status==='retry_wait').length;
  const failed=recent.filter(run=>run.status==='failed').length;
  const openEvents=events.filter(event=>event.status==='open').length;
  const latest=runs[0];
  const date=(value:string|null)=>value?new Date(value).toLocaleString():'—';
  return <section className="operations-special-panel operations-reliability-panel">
    <div className="operations-records-heading">
      <div><h3>Live backend reliability</h3><p>Work-unit history and scheduled HTTP failure signals from the production database.</p></div>
      <button className="subtle-button" type="button" onClick={()=>void refresh()} disabled={loading}><RefreshCw size={14}/>{loading?'Refreshing…':'Refresh signals'}</button>
    </div>
    {error&&<p className="inline-message error-message" role="alert">{error}</p>}
    <div className="operations-mini-kpis operations-reliability-kpis">
      <article><span>Latest worker run</span><strong>{loading?'…':latest?.status?.replaceAll('_',' ')??'No run yet'}</strong><small>{latest?date(latest.started_at):'Waiting for a queued homework request'}</small></article>
      <article><span>Completed · 24h</span><strong>{loading?'…':successful}</strong><small>Work items acknowledged and delivered</small></article>
      <article><span>Retrying · 24h</span><strong>{loading?'…':retrying}</strong><small>Returned to the queue with backoff</small></article>
      <article><span>Open incidents</span><strong>{loading?'…':openEvents+failed}</strong><small>{openEvents} captured endpoint events · {failed} terminal worker failures</small></article>
    </div>
    <div className="operations-reliability-flow">
      <div><span>01</span><strong>Scheduled trigger</strong><small>Runs once per minute</small></div>
      <div><span>02</span><strong>Atomic claim</strong><small>One request · lease protected</small></div>
      <div><span>03</span><strong>Background execution</strong><small>Provider timeout is bounded</small></div>
      <div><span>04</span><strong>Save or retry</strong><small>Exponential backoff · max 5 attempts</small></div>
    </div>
    <div className="operations-records-heading"><div><h3>Background job history</h3><p>{runs.length} latest recorded work units · empty cron ticks are not counted as completed work.</p></div></div>
    {runs.length?<div className="operations-record-list">{runs.slice(0,20).map(run=><article key={run.id}>
      <span className={'operations-record-severity '+(run.status==='succeeded'?'low':run.status==='failed'?'high':run.status==='retry_wait'?'medium':'info')}>{run.status.replaceAll('_',' ')}</span>
      <div className="operations-record-content"><strong>{run.job_key.replaceAll('-',' ')}</strong>
        <p>Attempt {run.attempt} · {run.items_processed} completed · {run.items_failed} failed{run.duration_ms===null?'':' · '+(run.duration_ms/1000).toFixed(1)+' s'}</p>
        <small>{date(run.started_at)}{run.error_code?' · '+run.error_code:''}</small>
        {run.error_detail&&<p className="operations-reliability-error-detail">{run.error_detail}</p>}
      </div>
    </article>)}</div>:<div className="operations-no-records"><Activity size={20}/><strong>{loading?'Loading worker history…':'No background work has run yet'}</strong><p>The worker history appears when a due learner request is claimed. An empty queue is not treated as a successful work item.</p></div>}
    <div className="operations-records-heading"><div><h3>Reliability incidents</h3><p>Deduplicated scheduled HTTP failures and exhausted work-item retries.</p></div></div>
    {events.length?<div className="operations-record-list">{events.slice(0,20).map(event=><article key={event.id}>
      <span className={'operations-record-severity '+event.severity}>{event.status}</span>
      <div className="operations-record-content"><strong>{event.title}</strong><p>{event.detail||'No additional diagnostic detail was captured.'}</p>
        <small>{event.job_key.replaceAll('-',' ')} · {event.source}{event.http_status?' · HTTP '+event.http_status:''} · {date(event.occurred_at)}</small>
      </div>
    </article>)}</div>:<div className="operations-no-records"><ShieldCheck size={20}/><strong>{loading?'Checking incidents…':'No captured incidents'}</strong><p>The database-side HTTP sweep has not recorded a scheduled endpoint failure in this event history.</p></div>}
  </section>
}

type IntegrationCheck = { provider_key:string; check_type:string; status:string; checked_at:string; latency_ms:number|null; http_status:number|null; details:Record<string,any> }
type SupabaseProviderCheck = {
  configured:boolean; status:string; checkedAt?:string;
  metrics?:{status:string;httpStatus:number;count:number;values:{name:string;labels:string;value:number}[]};
  logs?:{status:string;httpStatus:number;sources:{source:string;event_count:number;latest_event:string;error_count:number}[]};
  backups?:{status:string;httpStatus:number;region:string|null;walg_enabled:boolean;pitr_enabled:boolean;backup_count:number;completed_count:number;latest_completed_at:string|null;latest_status:string|null};
}
function IntegrationsPanel({isFounder}:{isFounder:boolean}) {
  const [checks,setChecks]=useState<IntegrationCheck[]>([])
  const [credentials,setCredentials]=useState({supabaseManagement:false,githubActions:false})
  const [aiProviders,setAiProviders]=useState({geminiConfigured:false,cloudflareConfigured:false})
  const [supabaseCheck,setSupabaseCheck]=useState<SupabaseProviderCheck|null>(null)
  const [githubStatus,setGithubStatus]=useState('')
  const [supabaseToken,setSupabaseToken]=useState('')
  const [githubToken,setGithubToken]=useState('')
  const [backupDbUrl,setBackupDbUrl]=useState('')
  const [backupServiceRoleKey,setBackupServiceRoleKey]=useState('')
  const [backupAgeRecipient,setBackupAgeRecipient]=useState('')
  const [savingBackup,setSavingBackup]=useState(false)
  const [saving,setSaving]=useState('')
  const [checking,setChecking]=useState('')
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const invoke=useCallback(async(action:string,extra:Record<string,unknown>={})=>{
    if(!supabase)throw new Error('The shared Study Space backend is not configured.')
    const {data,error:invokeError}=await supabase.functions.invoke('monitor-enterprise-integrations',{body:{action,...extra}})
    if(invokeError)throw new Error(invokeError.message||'The integration service could not be reached.')
    if(data?.error)throw new Error(data.error)
    return data
  },[])
  const refresh=useCallback(async()=>{
    if(!supabase)return
    setLoading(true);setError('')
    try{
      const data=await invoke('status')
      setCredentials(data.credentials??{supabaseManagement:false,githubActions:false})
      setAiProviders(data.aiProviders??{geminiConfigured:false,cloudflareConfigured:false})
      setChecks((data.checks??[]) as IntegrationCheck[])
      const metric=data.checks?.find((x:IntegrationCheck)=>x.provider_key==='supabase_management'&&x.check_type==='metrics')
      const logs=data.checks?.find((x:IntegrationCheck)=>x.provider_key==='supabase_management'&&x.check_type==='logs')
      const backups=data.checks?.find((x:IntegrationCheck)=>x.provider_key==='supabase_backups'&&x.check_type==='backup_inventory')
      if(metric||logs||backups){
        setSupabaseCheck({
          configured:!!data.credentials?.supabaseManagement,
          status:metric?.status??'not_configured',
          metrics:metric?{status:metric.status,httpStatus:metric.http_status??0,count:metric.details?.metric_count??0,values:metric.details?.metrics??[]}:undefined,
          logs:logs?{status:logs.status,httpStatus:logs.http_status??0,sources:logs.details?.sources??[]}:undefined,
          backups:backups?{status:backups.status,httpStatus:backups.http_status??0,...backups.details}:undefined,
        })
      }
    }catch(reason){setError(reason instanceof Error?reason.message:'Integration status could not be loaded.')}
    setLoading(false)
  },[invoke])
  useEffect(()=>{void refresh()},[refresh])
  const saveCredential=async(kind:'supabase'|'github')=>{
    const token=kind==='supabase'?supabaseToken.trim():githubToken.trim()
    if(!token)return
    setSaving(kind);setError('');setMessage('')
    try{
      const data=await invoke(kind==='supabase'?'save_supabase_token':'save_github_token',{token})
      setMessage(data.message||'Credential stored securely.')
      if(kind==='supabase')setSupabaseToken('');else setGithubToken('')
      await refresh()
    }catch(reason){setError(reason instanceof Error?reason.message:'Credential could not be stored.')}
    setSaving('')
  }
  const saveBackupSetup=async()=>{
    if(!backupDbUrl.trim()||!backupServiceRoleKey.trim()||!backupAgeRecipient.trim())return
    setSavingBackup(true);setError('');setMessage('')
    try{
      const data=await invoke('configure_backup',{databaseUrl:backupDbUrl.trim(),storageServiceKey:backupServiceRoleKey.trim(),ageRecipient:backupAgeRecipient.trim()})
      setMessage(data.message||'Encrypted backup credentials configured.')
      setBackupDbUrl('');setBackupServiceRoleKey('');setBackupAgeRecipient('')
      await refresh()
    }catch(reason){setError(reason instanceof Error?reason.message:'Backup credentials could not be configured.')}
    setSavingBackup(false)
  }
  const checkSupabase=async()=>{
    setChecking('supabase');setError('');setMessage('')
    try{const data=await invoke('check_supabase');setSupabaseCheck(data.supabase);setMessage('Supabase provider checks completed from live API responses.');await refresh()}
    catch(reason){setError(reason instanceof Error?reason.message:'Supabase provider check failed.')}
    setChecking('')
  }
  const checkGithub=async()=>{
    setChecking('github');setError('')
    try{const data=await invoke('check_github');setGithubStatus(data.github?.status??'error');setMessage(data.github?.message??'GitHub check completed.');await refresh()}
    catch(reason){setError(reason instanceof Error?reason.message:'GitHub provider check failed.')}
    setChecking('')
  }
  const latest=(provider:string,type:string)=>checks.find(item=>item.provider_key===provider&&item.check_type===type)
  const statusLabel=(value:string|undefined)=>!value?'Not checked':value==='connected'?'Connected':value==='degraded'?'Read only / partial':value==='permission_missing'?'Permission missing':value==='not_configured'?'Not connected':'Error';
  return <section className="operations-special-panel">
    <div className="operations-records-heading"><div><h3>Verified integration registry</h3><p>Provider states come from stored credentials and live authenticated checks. No status is seeded or manually marked healthy.</p></div><button className="subtle-button" type="button" onClick={()=>void refresh()} disabled={loading}>{loading?'Refreshing…':'Refresh status'}</button></div>
    {error&&<p className="inline-message error-message">{error}</p>}
    {message&&<p className="inline-message success-message">{message}</p>}
    <div className="operations-integration-grid">
      <article><div><strong>Supabase Management API</strong><span className="operations-integration-status">{credentials.supabaseManagement?statusLabel(latest('supabase_management','metrics')?.status):'Not connected'}</span></div><p>Project metrics, unified service logs and backup inventory.</p><small>{credentials.supabaseManagement?'Credential encrypted in Supabase Vault':'No Management API token stored'}</small></article>
      <article><div><strong>GitHub Actions</strong><span className="operations-integration-status">{credentials.githubActions?statusLabel(githubStatus||latest('github_actions','connectivity')?.status):'Public read-only'}</span></div><p>Workflow history is public. Authenticated dispatch and rollback require a repository-scoped write token.</p><small>{credentials.githubActions?'Credential encrypted in Supabase Vault':'Currently public read-only'}</small></article>
      <article><div><strong>Google Gemini</strong><span className="operations-integration-status">{aiProviders.geminiConfigured?'Configured':'Not configured'}</span></div><p>Administrator MIΛ primary provider; tested through the AI Health Center.</p><small>Server-side Edge Function secret</small></article>
      <article><div><strong>Cloudflare Workers AI</strong><span className="operations-integration-status">{aiProviders.cloudflareConfigured?'Configured':'Not configured'}</span></div><p>Learner MIΛ provider and administrator fallback provider.</p><small>Server-side Edge Function secrets</small></article>
      <article><div><strong>Mobile money / banking</strong><span className="operations-integration-status">Not connected</span></div><p>No merchant API feed is configured. Payments remain manually verified; no transactions are fabricated.</p><small>Requires approved merchant API credentials</small></article>
    </div>
    {isFounder&&<div className="operations-integration-setup">
      <div className="operations-records-heading"><div><h3>Secure provider setup</h3><p>Credentials are submitted to the authenticated Edge Function and encrypted in Supabase Vault. They are never written to browser storage or returned.</p></div></div>
      <form className="operations-record-form" onSubmit={event=>{event.preventDefault();void saveCredential('supabase')}}>
        <strong>Supabase Management API token</strong>
        <p>Required scopes: analytics_logs_read and backups_read for this project.</p>
        <label>Management API token<input type="password" autoComplete="off" value={supabaseToken} onChange={event=>setSupabaseToken(event.target.value)} placeholder="Paste scoped Supabase access token"/></label>
        <button className="primary-button" type="submit" disabled={saving==='supabase'||!supabaseToken.trim()}>{saving==='supabase'?'Validating and storing…':credentials.supabaseManagement?'Replace Supabase token':'Connect Supabase'}</button>
      </form>
      <form className="operations-record-form" onSubmit={event=>{event.preventDefault();void saveCredential('github')}}>
        <strong>GitHub Actions token</strong>
        <p>Fine-grained token restricted to Mayendzeke/studyspace-monitor with Actions: read/write, Secrets: read/write and Contents: read. Restrict the token to this repository.</p>
        <label>GitHub token<input type="password" autoComplete="off" value={githubToken} onChange={event=>setGithubToken(event.target.value)} placeholder="Paste repository-scoped GitHub token"/></label>
        <button className="primary-button" type="submit" disabled={saving==='github'||!githubToken.trim()}>{saving==='github'?'Validating and storing…':credentials.githubActions?'Replace GitHub token':'Connect GitHub'}</button>
      </form>
      <form className="operations-record-form" onSubmit={event=>{event.preventDefault();void saveBackupSetup()}}>
        <strong>Encrypted backup credentials</strong><a href="https://github.com/Mayendzeke/studyspace-monitor/blob/main/docs/BACKUP_RECOVERY.md" target="_blank" rel="noreferrer">Open the backup and restore runbook</a>
        <p>These are encrypted to the repository's GitHub public key and stored as Actions secrets. They are not saved in the browser or returned. Keep the age private identity offline; generate it with age-keygen on a trusted computer.</p>
        <label>Supabase PostgreSQL connection string<input type="password" autoComplete="off" value={backupDbUrl} onChange={event=>setBackupDbUrl(event.target.value)} placeholder="postgresql://…"/></label>
        <label>Supabase service role / secret API key<input type="password" autoComplete="off" value={backupServiceRoleKey} onChange={event=>setBackupServiceRoleKey(event.target.value)} placeholder="Production Storage service key"/></label>
        <label>Age public recipient<input type="password" autoComplete="off" value={backupAgeRecipient} onChange={event=>setBackupAgeRecipient(event.target.value)} placeholder="age1… public recipient"/></label>
        <button className="primary-button" type="submit" disabled={savingBackup||!credentials.githubActions||!backupDbUrl.trim()||!backupServiceRoleKey.trim()||!backupAgeRecipient.trim()}>{savingBackup?'Validating and encrypting…':'Configure encrypted backups'}</button>
      </form>
    </div>}
    <div className="operations-integration-checks">
      <div className="operations-records-heading"><div><h3>Supabase platform telemetry</h3><p>Real provider metrics, service logs and backup inventory</p></div><button className="primary-button" type="button" onClick={()=>void checkSupabase()} disabled={checking==='supabase'||!credentials.supabaseManagement}>{checking==='supabase'?'Checking provider…':'Run live Supabase checks'}</button></div>
      {supabaseCheck?.metrics&&<div className="operations-mini-kpis"><article><span>Metrics endpoint</span><strong>{statusLabel(supabaseCheck.metrics.status)}</strong></article><article><span>Prometheus metrics</span><strong>{supabaseCheck.metrics.count}</strong></article><article><span>Unified logs</span><strong>{statusLabel(supabaseCheck.logs?.status)}</strong></article><article><span>Backup inventory</span><strong>{statusLabel(supabaseCheck.backups?.status)}</strong></article><article><span>Completed backups</span><strong>{supabaseCheck.backups?.completed_count??'—'}</strong></article><article><span>PITR enabled</span><strong>{supabaseCheck.backups?.pitr_enabled?'Yes':'No'}</strong></article></div>}
      {supabaseCheck?.metrics?.values?.length?<div className="operations-record-list">{supabaseCheck.metrics.values.slice(0,16).map((metric,index)=><article key={metric.name+metric.labels+index}><span className="operations-record-severity">Metric</span><div className="operations-record-content"><strong>{metric.name}</strong><p>{metric.value}{metric.labels?' · '+metric.labels:''}</p></div></article>)}</div>:<p className="operations-source-note">{credentials.supabaseManagement?'No provider metrics have been returned yet. Run a live check to retrieve them.':'Connect the scoped Supabase Management API token to retrieve actual CPU, memory, disk, WAL and connection metrics.'}</p>}
      {supabaseCheck?.logs?.sources?.length?<div className="operations-record-list">{supabaseCheck.logs.sources.map(row=><article key={row.source}><span className="operations-record-severity">{row.source}</span><div className="operations-record-content"><strong>{Number(row.event_count).toLocaleString()} events in the last hour</strong><p>{Number(row.error_count).toLocaleString()} HTTP errors · latest {row.latest_event?new Date(row.latest_event).toLocaleString():'not reported'}</p></div></article>)}</div>:null}
      {supabaseCheck?.backups&&<div className="operations-source-boundary"><Database size={18}/><p><strong>Backup inventory:</strong> {supabaseCheck.backups.completed_count} completed backup(s); latest {supabaseCheck.backups.latest_completed_at?new Date(supabaseCheck.backups.latest_completed_at).toLocaleString():'no completed backup reported'}. WAL-G {supabaseCheck.backups.walg_enabled?'enabled':'not enabled'}; PITR {supabaseCheck.backups.pitr_enabled?'enabled':'not enabled'}. A missing backup is not represented as healthy.</p></div>}
    </div>
    <div className="operations-records-heading"><div><h3>Latest verified integration checks</h3><p>Persisted results from actual provider responses</p></div><button className="subtle-button" type="button" onClick={()=>void checkGithub()} disabled={checking==='github'}>{checking==='github'?'Checking…':'Check GitHub API'}</button></div>
    {checks.length?<div className="operations-record-list">{checks.slice(0,12).map((item,index)=><article key={item.provider_key+item.check_type+item.checked_at+index}><span className="operations-record-severity">{item.status.replaceAll('_',' ')}</span><div className="operations-record-content"><strong>{item.provider_key.replaceAll('_',' ')} · {item.check_type.replaceAll('_',' ')}</strong><p>{item.http_status?'HTTP '+item.http_status:'No HTTP status'}{item.latency_ms===null?'':' · '+item.latency_ms+' ms'}</p><small>{new Date(item.checked_at).toLocaleString()}</small></div></article>)}</div>:<div className="operations-no-records"><Workflow size={20}/><strong>No provider checks recorded</strong><p>Run a provider check after configuring its credential. Nothing is marked connected until a real response is received.</p></div>}
  </section>
}
type DeploymentRun = {id:number;name:string;display_title:string;status:string;conclusion:string|null;html_url:string;run_started_at:string;head_branch:string;head_sha:string}
function DeploymentPanel({isFounder}:{isFounder:boolean}) {
  const [runs,setRuns]=useState<DeploymentRun[]>([])
  const [configured,setConfigured]=useState(false)
  const [loading,setLoading]=useState(true)
  const [busy,setBusy]=useState(false)
  const [selectedSha,setSelectedSha]=useState('')
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const refresh=useCallback(async()=>{
    if(!supabase)return
    setLoading(true);setError('')
    const {data,error:invokeError}=await supabase.functions.invoke('monitor-enterprise-integrations',{body:{action:'check_github'}})
    if(invokeError||data?.error)setError(invokeError?.message||data?.error||'GitHub workflow status could not be read.')
    else{
      const result=data.github
      const nextRuns=(result?.runs??[]) as DeploymentRun[]
      setRuns(nextRuns);setConfigured(result?.configured===true)
      setSelectedSha(current=>current||nextRuns.find(run=>run.conclusion==='success'&&run.head_branch==='main')?.head_sha||'')
      if(!result?.readAccess)setError(result?.message||'GitHub repository status is unavailable.')
    }
    setLoading(false)
  },[])
  useEffect(()=>{void refresh()},[refresh])
  const successfulRuns=runs.filter(run=>run.conclusion==='success'&&run.head_branch==='main')
  const dispatch=async(action:'deploy_main'|'rollback')=>{
    if(!supabase||!isFounder||busy)return
    const confirmation=action==='rollback'
      ? 'Deploy the selected earlier successful commit to the live Study Space Monitor site? This replaces the current production version.'
      : 'Build and deploy the current main branch to the live Study Space Monitor site?'
    if(!window.confirm(confirmation))return
    setBusy(true);setError('');setMessage('')
    const {data,error:invokeError}=await supabase.functions.invoke('monitor-enterprise-integrations',{
      body:action==='rollback'?{action,targetSha:selectedSha}:{action},
    })
    if(invokeError||data?.error)setError(invokeError?.message||data?.error||'GitHub did not accept the deployment request.')
    else{setMessage(data.message||'Deployment queued.');await refresh()}
    setBusy(false)
  }
  return <section className="operations-special-panel">
    <div className="operations-records-heading"><div><h3>Live GitHub Actions deployment control</h3><p>Workflow runs from the Study Space Monitor repository; deploys are gated by the production build and regression suite.</p></div><button className="subtle-button" type="button" onClick={()=>void refresh()} disabled={loading}>{loading?'Refreshing…':'Refresh workflows'}</button></div>
    {error&&<p className="inline-message error-message">{error}</p>}
    {message&&<p className="inline-message success-message">{message}</p>}
    <div className="operations-mini-kpis"><article><span>Workflow history</span><strong>{loading?'…':runs.length}</strong></article><article><span>Successful main builds</span><strong>{loading?'…':successfulRuns.length}</strong></article><article><span>Authenticated deployment token</span><strong>{loading?'…':configured?'Configured':'Not connected'}</strong></article></div>
    {isFounder&&<div className="operations-deployment-actions">
      <button className="primary-button" type="button" disabled={busy||!configured} onClick={()=>void dispatch('deploy_main')}>{busy?'Queueing…':'Deploy current main'}</button>
      <label>Rollback target · successful main deployment<select value={selectedSha} onChange={event=>setSelectedSha(event.target.value)}><option value="">Select successful commit</option>{successfulRuns.map(run=><option key={run.id} value={run.head_sha}>{run.head_sha.slice(0,12)} · {new Date(run.run_started_at).toLocaleString()}</option>)}</select></label>
      <button className="subtle-button" type="button" disabled={busy||!configured||!selectedSha} onClick={()=>void dispatch('rollback')}>Rollback to selected commit</button>
      {!configured&&<p>Connect a repository-scoped GitHub Actions token in Integrations before enabling deployment and rollback controls.</p>}
    </div>}
    {runs.length?<div className="operations-run-list">{runs.map(run=><article key={run.id}><span className={'operations-run-state '+(run.conclusion||run.status)}>{run.conclusion||run.status}</span><div><strong>{run.display_title||run.name}</strong><small>{run.head_branch} · {run.head_sha.slice(0,7)} · {new Date(run.run_started_at).toLocaleString()}</small></div><a href={run.html_url} target="_blank" rel="noreferrer">Details</a></article>)}</div>:<div className="operations-no-records"><GitBranch size={20}/><strong>{loading?'Loading GitHub workflow history…':'No GitHub workflow runs returned'}</strong><p>Workflow history is retrieved directly from GitHub. An empty result is not treated as a successful deployment.</p></div>}
  </section>
}


type RecoveryRun = {id:number;name:string;display_title:string;status:string;conclusion:string|null;html_url:string;run_started_at:string;head_branch:string;head_sha:string;event:string;run_number:number}
type BackupRelease = {tag_name:string;name:string;created_at:string;html_url:string;assets:{name:string;size:number;browser_download_url:string}[]}
function RecoveryPanel({isFounder}:{isFounder:boolean}) {
  const [runs,setRuns]=useState<RecoveryRun[]>([])
  const [backupReleases,setBackupReleases]=useState<BackupRelease[]>([])
  const [githubAuthenticated,setGithubAuthenticated]=useState(false)
  const [backupSecretsConfigured,setBackupSecretsConfigured]=useState<boolean|null>(null)
  const [githubStatus,setGithubStatus]=useState('not_checked')
  const [backupInfo,setBackupInfo]=useState<{status:string;configured:boolean;region?:string|null;walg_enabled?:boolean;pitr_enabled?:boolean;backup_count?:number;completed_count?:number;latest_status?:string|null;latest_completed_at?:string|null}|null>(null)
  const [loading,setLoading]=useState(true)
  const [running,setRunning]=useState(false)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const refresh=useCallback(async()=>{
    if(!supabase)return
    setLoading(true);setError('')
    const {data,error:invokeError}=await supabase.functions.invoke('monitor-enterprise-integrations',{body:{action:'check_recovery'}})
    if(invokeError||data?.error)setError(invokeError?.message||data?.error||'Recovery inventory could not be read.')
    else{
      const recovery=data.recovery
      setRuns((recovery?.github?.runs??[]) as RecoveryRun[])
      setBackupReleases((recovery?.github?.backupReleases??[]) as BackupRelease[])
      setGithubAuthenticated(recovery?.github?.authenticated===true)
      setBackupSecretsConfigured(recovery?.github?.backupSecretsConfigured??null)
      setGithubStatus(recovery?.github?.status??'error')
      setBackupInfo(recovery?.supabase??null)
    }
    setLoading(false)
  },[])
  useEffect(()=>{void refresh()},[refresh])
  const runBackup=async()=>{
    if(!supabase||!isFounder||!githubAuthenticated||backupSecretsConfigured!==true||running)return
    if(!window.confirm('Start the encrypted production database and Storage backup workflow now? The backup is not complete until GitHub reports a successful run.'))return
    setRunning(true);setError('');setMessage('')
    const {data,error:invokeError}=await supabase.functions.invoke('monitor-enterprise-integrations',{body:{action:'run_backup'}})
    if(invokeError||data?.error)setError(invokeError?.message||data?.error||'Backup workflow could not be queued.')
    else{setMessage(data.message||'Backup workflow queued.');await refresh()}
    setRunning(false)
  }
  const latest=runs[0]
  const latestSuccess=runs.find(run=>run.conclusion==='success')
  return <section className="operations-special-panel">
    <div className="operations-records-heading"><div><h3>Disaster recovery & backup control</h3><p>Live Supabase backup inventory and GitHub backup workflow history</p></div><button className="subtle-button" type="button" onClick={()=>void refresh()} disabled={loading}>{loading?'Refreshing…':'Refresh recovery status'}</button></div>
    {error&&<p className="inline-message error-message">{error}</p>}
    {message&&<p className="inline-message success-message">{message}</p>}
    <div className="operations-mini-kpis">
      <article><span>Backup workflow</span><strong>{loading?'…':latest?.conclusion??latest?.status??'No runs'}</strong></article>
      <article><span>Last successful backup job</span><strong>{loading?'…':latestSuccess?new Date(latestSuccess.run_started_at).toLocaleDateString():'None recorded'}</strong></article>
      <article><span>Supabase physical backups</span><strong>{loading?'…':backupInfo?.configured?backupInfo.completed_count??0:'Not connected'}</strong></article>
      <article><span>Point-in-time recovery</span><strong>{loading?'…':backupInfo?.configured?(backupInfo.pitr_enabled?'Enabled':'Not enabled'):'Not verified'}</strong></article><article><span>Encrypted backup setup</span><strong>{loading?'…':backupSecretsConfigured===true?'Configured':backupSecretsConfigured===false?'Incomplete':'Not verified'}</strong></article><article><span>Stored recovery releases</span><strong>{loading?'…':backupReleases.length}</strong></article>
    </div>
    <div className="operations-deployment-actions">
      {isFounder&&<button className="primary-button" type="button" disabled={running||!githubAuthenticated||backupSecretsConfigured!==true} onClick={()=>void runBackup()}>{running?'Queueing backup…':'Run encrypted backup now'}</button>}
      <div><strong>GitHub backup runner</strong><p>{githubStatus==='connected'?'Workflow history is available from GitHub.':githubStatus==='degraded'?'Public workflow history is read-only; authenticated dispatch is not configured.':'Workflow history is currently unavailable.'} Backup secrets {backupSecretsConfigured===true?'are verified.':backupSecretsConfigured===false?'are incomplete.':'have not been verified.'}</p></div>
      <div><strong>Backup destination</strong><p>Encrypted GitHub Releases · rolling seven-release retention · database and Storage objects</p></div>
    </div>
    {!backupInfo?.configured&&<div className="operations-source-boundary"><Database size={18}/><p><strong>Supabase backup inventory is not connected.</strong> Connect a Management API token with backups_read permission in Integrations to inspect provider-managed backups. No backup availability is assumed.</p></div>}
    {backupInfo?.configured&&<div className="operations-source-boundary"><Database size={18}/><p><strong>Supabase backup inventory:</strong> {backupInfo.completed_count??0} completed backup(s), latest {backupInfo.latest_completed_at?new Date(backupInfo.latest_completed_at).toLocaleString():'none reported'}; WAL-G {backupInfo.walg_enabled?'enabled':'not enabled'}, PITR {backupInfo.pitr_enabled?'enabled':'not enabled'}.</p></div>}
    {runs.length?<div className="operations-run-list">{runs.map(run=><article key={run.id}><span className={'operations-run-state '+(run.conclusion||run.status)}>{run.conclusion||run.status}</span><div><strong>{run.display_title||run.name}</strong><small>Run #{run.run_number} · {run.event} · {new Date(run.run_started_at).toLocaleString()}</small></div><a href={run.html_url} target="_blank" rel="noreferrer">Details</a></article>)}</div>:<div className="operations-no-records"><ShieldAlert size={20}/><strong>{loading?'Loading backup workflow history…':'No backup workflow runs recorded'}</strong><p>The scheduled backup workflow remains blocked until its database URL, Storage service key and encryption recipient are configured and verified in GitHub Actions. A missing run is not a successful backup.</p></div>}
    <div className="operations-records-heading"><div><h3>Encrypted recovery releases</h3><p>Rolling seven-release retention · encrypted database and Storage archive assets</p></div></div>
    {backupReleases.length?<div className="operations-run-list">{backupReleases.map(release=><article key={release.tag_name}><span className="operations-run-state success">Encrypted</span><div><strong>{release.name||release.tag_name}</strong><small>{new Date(release.created_at).toLocaleString()} · {release.assets.length} assets · {(release.assets.reduce((sum,asset)=>sum+asset.size,0)/1024/1024).toFixed(1)} MB</small></div><a href={release.html_url} target="_blank" rel="noreferrer">Open release</a></article>)}</div>:<div className="operations-no-records"><Database size={20}/><strong>{loading?'Loading encrypted releases…':'No encrypted recovery releases yet'}</strong><p>A release is published only after a real database and Storage backup has been encrypted and completed successfully.</p></div>}
    <div className="operations-source-boundary"><ShieldCheck size={18}/><p><strong>Recovery boundary:</strong> backups are encrypted before upload. The age private identity must remain offline. Database restores should first be tested against a separate recovery project; restoring production is a destructive, downtime-causing action.</p></div>
  </section>
}

type TelemetryRow = { id:number; event_type:string; route:string; duration_ms:number|null; detail:string|null; created_at:string }
function TelemetryPanel() {
  const [rows,setRows]=useState<TelemetryRow[]>([])
  const [platformLogs,setPlatformLogs]=useState<{source:string;event_count:number;latest_event:string;error_count:number}[]>([])
  const [platformStatus,setPlatformStatus]=useState('not_checked')
  const [loading,setLoading]=useState(true)
  const [checkingLogs,setCheckingLogs]=useState(false)
  const [error,setError]=useState('')
  const refresh=useCallback(async()=>{
    if(!supabase)return
    setLoading(true);setError('')
    const {data,error:queryError}=await supabase.from('monitor_client_telemetry').select('id,event_type,route,duration_ms,detail,created_at').order('created_at',{ascending:false}).limit(60)
    if(queryError)setError(queryError.message)
    else setRows((data??[]) as TelemetryRow[])
    setLoading(false)
  },[])
  const checkPlatformLogs=async()=>{
    if(!supabase||checkingLogs)return
    setCheckingLogs(true)
    const {data,error:invokeError}=await supabase.functions.invoke('monitor-enterprise-integrations',{body:{action:'check_platform_logs'}})
    if(invokeError){setPlatformStatus('error');setError(invokeError.message||'Supabase platform logs could not be loaded.')}
    else{
      const result=data?.platformLogs
      setPlatformStatus(result?.status??'error')
      setPlatformLogs((result?.sources??[]) as {source:string;event_count:number;latest_event:string;error_count:number}[])
      if(result?.message&&result.status!=='not_configured')setError(result.message)
    }
    setCheckingLogs(false)
  }
  useEffect(()=>{void refresh();void checkPlatformLogs()},[refresh])
  return <section className="operations-special-panel">
    <div className="operations-records-heading"><div><h3>Application telemetry</h3><p>{rows.length} recent authenticated client events from the live Monitor session</p></div><button className="subtle-button" type="button" onClick={()=>void refresh()} disabled={loading}>{loading?'Refreshing…':'Refresh client telemetry'}</button></div>
    {error&&<p className="inline-message error-message">{error}</p>}
    <div className="operations-records-heading"><div><h3>Supabase server & platform logs</h3><p>Authenticated unified log aggregation · last hour</p></div><button className="subtle-button" type="button" onClick={()=>void checkPlatformLogs()} disabled={checkingLogs}>{checkingLogs?'Checking logs…':'Refresh platform logs'}</button></div>
    <div className="operations-mini-kpis"><article><span>Platform log source</span><strong>{platformStatus==='connected'?'Connected':platformStatus==='not_configured'?'Not connected':platformStatus==='permission_missing'?'Permission missing':platformStatus==='error'?'Error':'Not checked'}</strong></article><article><span>Service categories</span><strong>{platformLogs.length}</strong></article><article><span>Events · last hour</span><strong>{platformLogs.reduce((sum,row)=>sum+Number(row.event_count||0),0).toLocaleString()}</strong></article><article><span>Errors · last hour</span><strong>{platformLogs.reduce((sum,row)=>sum+Number(row.error_count||0),0).toLocaleString()}</strong></article></div>
    {platformLogs.length?<div className="operations-record-list">{platformLogs.map(row=><article key={row.source}><span className="operations-record-severity">{row.source}</span><div className="operations-record-content"><strong>{Number(row.event_count).toLocaleString()} events · {Number(row.error_count).toLocaleString()} errors</strong><p>Latest event {row.latest_event?new Date(row.latest_event).toLocaleString():'not reported'}</p></div></article>)}</div>:<div className="operations-no-records"><Server size={20}/><strong>{platformStatus==='not_configured'?'Supabase platform logs are not connected':loading||checkingLogs?'Loading server logs…':'No platform log rows returned'}</strong><p>Connect a Supabase Management API token with analytics_logs_read permission in Integrations. The log view stays unavailable until the provider returns real records.</p></div>}
    <div className="operations-records-heading"><div><h3>Browser events & page performance</h3><p>Authenticated page loads, navigation and runtime errors; no user-entered diagnostics</p></div></div>
    {rows.length?<div className="operations-record-list">{rows.map(row=><article key={row.id}><span className="operations-record-severity">{row.event_type.replaceAll('_',' ')}</span><div className="operations-record-content"><strong>{row.route||'Monitor workspace'}</strong><p>{row.detail||'No additional diagnostic detail.'}</p><small>{new Date(row.created_at).toLocaleString()}{row.duration_ms===null?'':' · '+row.duration_ms+' ms'}</small></div></article>)}</div>:<div className="operations-no-records"><Activity size={20}/><strong>{loading?'Loading telemetry…':'No telemetry events yet'}</strong><p>Authenticated page-load, navigation and runtime-error events are recorded after a staff member signs in to the deployed Monitor.</p></div>}
  </section>
}

type AiHealthRow = { provider:string; purpose:string; request_count:number; input_characters:number; output_characters:number; last_used_at:string }
type AiProviderEventSummary = { provider:string; model:string; purpose:string; request_count:number; successful_count:number; failed_count:number; fallback_count:number; average_duration_ms:number|null; p95_duration_ms:number|null; last_event_at:string }
function AiHealthPanel({canManage}:{canManage:boolean}) {
  const [rows,setRows]=useState<AiHealthRow[]>([])
  const [events,setEvents]=useState<AiProviderEventSummary[]>([])
  const [loading,setLoading]=useState(true)
  const [testing,setTesting]=useState(false)
  const [error,setError]=useState('')
  const [testResult,setTestResult]=useState('')
  const refresh=useCallback(async()=>{
    if(!supabase)return
    setLoading(true);setError('')
    const [usageResult,eventResult]=await Promise.all([
      supabase.rpc('monitor_ai_health_summary',{p_days:7}),
      supabase.rpc('monitor_ai_provider_summary',{p_days:30}),
    ])
    if(usageResult.error||eventResult.error)setError(usageResult.error?.message||eventResult.error?.message||'AI health data could not be loaded.')
    else {
      setRows((usageResult.data??[]) as AiHealthRow[])
      setEvents((eventResult.data??[]) as AiProviderEventSummary[])
    }
    setLoading(false)
  },[])
  useEffect(()=>{void refresh()},[refresh])
  const requests=rows.reduce((sum,row)=>sum+Number(row.request_count||0),0)
  const input=rows.reduce((sum,row)=>sum+Number(row.input_characters||0),0)
  const output=rows.reduce((sum,row)=>sum+Number(row.output_characters||0),0)
  const providerRequests=events.reduce((sum,row)=>sum+Number(row.request_count||0),0)
  const providerFailures=events.reduce((sum,row)=>sum+Number(row.failed_count||0),0)
  const fallbackCount=events.reduce((sum,row)=>sum+Number(row.fallback_count||0),0)
  const testProviders=async()=>{
    if(!supabase||testing)return
    setTesting(true);setError('');setTestResult('')
    const {data,error:invokeError}=await supabase.functions.invoke('mia-monitor-assistant',{body:{action:'healthcheck'}})
    if(invokeError)setError(invokeError.message||'The live AI provider test failed.')
    else if(data?.success){
      setTestResult('Live generation succeeded through '+data.provider+' · '+data.model+(data.fallbackUsed?' · automatic fallback used':' · primary path')+'.')
      await refresh()
    }else setError(data?.error||'The AI provider test did not return a verified response.')
    setTesting(false)
  }
  return <section className="operations-special-panel">
    <div className="operations-records-heading"><div><h3>AI Health Center</h3><p>Real generation usage and server-recorded provider outcomes; no synthetic uptime or latency values</p></div><div className="operations-workspace-actions"><button className="subtle-button" type="button" onClick={()=>void refresh()} disabled={loading}>{loading?'Refreshing…':'Refresh data'}</button>{canManage&&<button className="primary-button" type="button" onClick={()=>void testProviders()} disabled={testing}>{testing?'Testing providers…':'Run live provider test'}</button>}</div></div>
    {error&&<p className="inline-message error-message">{error}</p>}
    {testResult&&<p className="inline-message success-message">{testResult}</p>}
    <div className="operations-mini-kpis">
      <article><span>Usage ledger requests · 7d</span><strong>{loading?'…':requests.toLocaleString()}</strong></article>
      <article><span>Input characters · 7d</span><strong>{loading?'…':input.toLocaleString()}</strong></article>
      <article><span>Output characters · 7d</span><strong>{loading?'…':output.toLocaleString()}</strong></article>
      <article><span>Instrumented provider requests · 30d</span><strong>{loading?'…':providerRequests.toLocaleString()}</strong></article>
      <article><span>Provider failures · 30d</span><strong>{loading?'…':providerFailures.toLocaleString()}</strong></article>
      <article><span>Fallback completions · 30d</span><strong>{loading?'…':fallbackCount.toLocaleString()}</strong></article>
    </div>
    <div className="operations-records-heading"><div><h3>Provider request telemetry</h3><p>Measured from actual server-side AI calls</p></div></div>
    {events.length?<div className="operations-record-list">{events.map((row,index)=><article key={row.provider+row.model+row.purpose+index}><span className="operations-record-severity">{row.provider}</span><div className="operations-record-content"><strong>{row.model} · {row.purpose.replaceAll('_',' ')}</strong><p>{row.request_count} requests · {row.successful_count} successful · {row.failed_count} failed · {row.fallback_count} fallback</p><small>Average {row.average_duration_ms===null?'—':row.average_duration_ms+' ms'} · p95 {row.p95_duration_ms===null?'—':row.p95_duration_ms+' ms'} · Last event {new Date(row.last_event_at).toLocaleString()}</small></div></article>)}</div>:<div className="operations-no-records"><Brain size={20}/><strong>{loading?'Loading provider telemetry…':'No instrumented provider calls yet'}</strong><p>New learner and administrator AI requests are now recorded with provider, model, outcome, fallback and duration. Older usage remains in the existing ledger.</p></div>}
    <div className="operations-records-heading"><div><h3>AI usage ledger</h3><p>Historical usage by provider and feature · last 7 days</p></div></div>
    {rows.length?<div className="operations-record-list">{rows.map((row,index)=><article key={row.provider+row.purpose+index}><span className="operations-record-severity">{row.provider}</span><div className="operations-record-content"><strong>{row.purpose.replaceAll('_',' ')}</strong><p>{Number(row.request_count).toLocaleString()} requests · {Number(row.input_characters).toLocaleString()} input · {Number(row.output_characters).toLocaleString()} output characters</p><small>Last used {new Date(row.last_used_at).toLocaleString()}</small></div></article>)}</div>:<div className="operations-no-records"><Brain size={20}/><strong>{loading?'Loading usage ledger…':'No AI usage in this window'}</strong><p>The usage ledger currently contains no events in the last seven days.</p></div>}
  </section>
}

type BiSummary = { window_days:number; learners_total:number; active_learners:number; study_sessions:number; assessment_submissions:number; ai_generations:number; finance_totals:{currency:string;income:number;expenses:number;net:number}[]; generated_at:string }
function BusinessIntelligencePanel() {
  const [summary,setSummary]=useState<BiSummary|null>(null)
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const refresh=useCallback(async()=>{
    if(!supabase)return
    setLoading(true);setError('')
    const {data,error:queryError}=await supabase.rpc('monitor_bi_summary',{p_days:30})
    if(queryError)setError(queryError.message)
    else setSummary(data as BiSummary)
    setLoading(false)
  },[])
  useEffect(()=>{void refresh()},[refresh])
  return <section className="operations-special-panel">
    <div className="operations-records-heading"><div><h3>Business intelligence · 30-day window</h3><p>Aggregate-only metrics from governed database sources</p></div><button className="subtle-button" type="button" onClick={()=>void refresh()} disabled={loading}>{loading?'Refreshing…':'Refresh BI'}</button></div>
    {error&&<p className="inline-message error-message">{error}</p>}
    <div className="operations-mini-kpis">
      <article><span>Total learners</span><strong>{loading?'…':Number(summary?.learners_total??0).toLocaleString()}</strong></article>
      <article><span>Active learners</span><strong>{loading?'…':Number(summary?.active_learners??0).toLocaleString()}</strong></article>
      <article><span>Study sessions</span><strong>{loading?'…':Number(summary?.study_sessions??0).toLocaleString()}</strong></article>
      <article><span>Assessment submissions</span><strong>{loading?'…':Number(summary?.assessment_submissions??0).toLocaleString()}</strong></article>
      <article><span>AI generations</span><strong>{loading?'…':Number(summary?.ai_generations??0).toLocaleString()}</strong></article>
    </div>
    <div className="operations-record-list">{(summary?.finance_totals??[]).map(item=><article key={item.currency}><span className="operations-record-severity">{item.currency}</span><div className="operations-record-content"><strong>Posted finance totals</strong><p>Income {Number(item.income).toFixed(2)} · Expenses {Number(item.expenses).toFixed(2)} · Net {Number(item.net).toFixed(2)}</p></div></article>)}</div>
    {summary?.generated_at&&<p className="operations-data-timestamp">Calculated {new Date(summary.generated_at).toLocaleString()}</p>}
  </section>
}

type FinanceEntry = { id:string; entry_date:string; entry_type:string; category:string; description:string; amount:number; currency:string; status:string; reference:string|null }
function FinanceLedgerPanel({canManage}:{canManage:boolean}) {
  type SubscriptionSummary={active_plan_assignments:number;expired_plan_assignments:number;missing_expiry:number;no_paid_plan:number;unverified_active_assignments:number;verified_payment_events:number;by_tier:{tier:string;active:number;expired:number;missing_expiry:number}[]}
  const [entries,setEntries]=useState<FinanceEntry[]>([])
  const [subscriptionSummary,setSubscriptionSummary]=useState<SubscriptionSummary|null>(null)
  const [isFounder,setIsFounder]=useState(false)
  const [loading,setLoading]=useState(true)
  const [saving,setSaving]=useState(false)
  const [statusBusyId,setStatusBusyId]=useState('')
  const [showForm,setShowForm]=useState(false)
  const [error,setError]=useState('')
  const [entryType,setEntryType]=useState('income')
  const [category,setCategory]=useState('')
  const [description,setDescription]=useState('')
  const [amount,setAmount]=useState('')
  const [currency,setCurrency]=useState('SZL')
  const [reference,setReference]=useState('')
  const [entryStatus,setEntryStatus]=useState('draft')
  const refresh=useCallback(async()=>{
    if(!supabase)return
    setLoading(true);setError('')
    const [ledger,subscriptions,founder]=await Promise.all([
      supabase.from('monitor_finance_entries').select('id,entry_date,entry_type,category,description,amount,currency,status,reference').order('entry_date',{ascending:false}).limit(100),
      supabase.rpc('monitor_finance_subscription_summary'),
      supabase.rpc('main_is_founder'),
    ])
    if(ledger.error)setError(ledger.error.message)
    else setEntries((ledger.data??[]) as FinanceEntry[])
    if(subscriptions.error)setError(subscriptions.error.message)
    else setSubscriptionSummary(subscriptions.data as SubscriptionSummary)
    setIsFounder(founder.data===true)
    setLoading(false)
  },[])
  useEffect(()=>{void refresh()},[refresh])
  const totals=useMemo(()=>Array.from(new Set(entries.filter(entry=>entry.status==='posted').map(entry=>entry.currency))).map(currencyCode=>{
    const posted=entries.filter(entry=>entry.status==='posted'&&entry.currency===currencyCode)
    const income=posted.filter(entry=>entry.entry_type==='income').reduce((sum,entry)=>sum+Number(entry.amount),0)
    const outflows=posted.filter(entry=>['expense','refund','payroll'].includes(entry.entry_type)).reduce((sum,entry)=>sum+Number(entry.amount),0)
    return {currency:currencyCode,income,outflows,net:income-outflows}
  }),[entries])
  const updateFinanceStatus=async(entry:FinanceEntry)=>{
    if(!supabase||!canManage)return
    if(entry.reference?.startsWith('momo:')){setError('Verified MTN MoMo receipts are immutable. Record any approved correction as a separate refund or adjustment.');return}
    const nextStatus=entry.status==='draft'?'posted':entry.status==='posted'?'void':'draft'
    setStatusBusyId(entry.id);setError('')
    const {data:userData,error:userError}=await supabase.auth.getUser()
    if(userError||!userData.user){setError(userError?.message||'Signed-in user could not be verified.');setStatusBusyId('');return}
    const {error:updateError}=await supabase.from('monitor_finance_entries').update({status:nextStatus,updated_by:userData.user.id}).eq('id',entry.id)
    if(updateError)setError(updateError.message)
    else await refresh()
    setStatusBusyId('')
  }
  const save=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault()
    if(!supabase||!canManage||!category.trim()||!amount||Number(amount)<=0)return
    if(entryType==='income'&&/subscription/i.test(category.trim())){setError('Subscription income is created automatically from the verified MTN MoMo payment audit. Do not enter it manually.');return}
    if(['income','refund'].includes(entryType)&&!reference.trim()){setError('Enter the receipt or original transaction reference for income and refunds.');return}
    if(entryType==='refund'&&description.trim().length<12){setError('Refunds require Founder approval and a documented major provider-error reason.');return}
    if(entryType==='income'&&reference.trim().startsWith('momo:')){setError('The momo: reference prefix is reserved for automatically verified subscription receipts.');return}
    const ledgerReference=entryType==='refund'?(reference.trim().startsWith('refund:')?reference.trim():'refund:'+reference.trim().replace(/^momo:/,'')):reference.trim()
    setSaving(true);setError('')
    const {data:userData,error:userError}=await supabase.auth.getUser()
    if(userError||!userData.user){setError(userError?.message||'Signed-in user could not be verified.');setSaving(false);return}
    const {error:insertError}=await supabase.from('monitor_finance_entries').insert({entry_type:entryType,category:category.trim(),description:description.trim(),amount:Number(amount),currency,status:entryStatus,reference:ledgerReference||null,created_by:userData.user.id,updated_by:userData.user.id})
    if(insertError)setError(insertError.message)
    else{setCategory('');setDescription('');setAmount('');setReference('');setShowForm(false);await refresh()}
    setSaving(false)
  }
  return <section className="operations-special-panel">
    <div className="operations-records-heading"><div><h3>Finance ledger</h3><p>Department-restricted entries with an auditable change history</p></div>{canManage&&<button className="primary-button" type="button" onClick={()=>setShowForm(value=>!value)}><Plus size={14}/>{showForm?'Close':'New ledger entry'}</button>}</div>
    {error&&<p className="inline-message error-message">{error}</p>}
    {subscriptionSummary&&<div className="operations-mini-kpis"><article><span>Active plan assignments</span><strong>{subscriptionSummary.active_plan_assignments}</strong></article><article><span>Expired plan assignments</span><strong>{subscriptionSummary.expired_plan_assignments}</strong></article><article><span>No paid plan</span><strong>{subscriptionSummary.no_paid_plan}</strong></article><article><span>Verified MTN MoMo payment events</span><strong>{subscriptionSummary.verified_payment_events}</strong></article>{subscriptionSummary.missing_expiry>0&&<article><span>Plans missing expiry</span><strong>{subscriptionSummary.missing_expiry}</strong></article>}{subscriptionSummary.unverified_active_assignments>0&&<article><span>Active plans without payment audit</span><strong>{subscriptionSummary.unverified_active_assignments}</strong></article>}</div>}
    {subscriptionSummary && subscriptionSummary.by_tier.length>0&&<div className="operations-run-list">{subscriptionSummary.by_tier.map(item=><article key={item.tier}><span className="operations-run-state">{item.tier}</span><div><strong>{item.active} active assignments</strong><small>{item.expired} expired · {item.missing_expiry} missing expiry</small></div></article>)}</div>}
    {totals.length>0&&<div className="operations-mini-kpis">{totals.map(item=><Fragment key={item.currency}><article><span>Posted income · {item.currency}</span><strong>{item.income.toFixed(2)}</strong></article><article><span>Posted outflows · {item.currency}</span><strong>{item.outflows.toFixed(2)}</strong></article><article><span>Net posted · {item.currency}</span><strong>{item.net.toFixed(2)}</strong></article></Fragment>)}</div>}
    {totals.length===0&&<p className="operations-source-note">No posted finance entries yet. Verified subscription receipts will appear automatically after the Founder confirms an MTN MoMo payment.</p>}
    {showForm&&canManage&&<form className="operations-record-form" onSubmit={save}>
      <div className="operations-form-row"><label>Entry type<select value={entryType} onChange={event=>setEntryType(event.target.value)}><option value="income">Income</option><option value="expense">Expense</option>{isFounder&&<option value="refund">Refund</option>}<option value="payroll">Payroll</option><option value="other">Other</option></select></label><label>Status<select value={entryStatus} onChange={event=>setEntryStatus(event.target.value)}><option value="draft">Draft</option><option value="posted">Posted</option><option value="void">Void</option></select></label></div>
      <div className="operations-form-row"><label>Category<input required maxLength={100} value={category} onChange={event=>setCategory(event.target.value)} placeholder="Subscription, expense, payroll…"/></label><label>Amount<input required type="number" min="0.01" step="0.01" value={amount} onChange={event=>setAmount(event.target.value)} placeholder="0.00"/></label></div>
      <div className="operations-form-row"><label>Currency<select value={currency} onChange={event=>setCurrency(event.target.value)}><option value="SZL">SZL · Emalangeni</option><option value="USD">USD</option><option value="ZAR">ZAR</option></select></label><label>Reference{['income','refund'].includes(entryType)?' · required':''}<input maxLength={120} value={reference} onChange={event=>setReference(event.target.value)} placeholder="Receipt / invoice / original payment reference"/></label></div>
      <label>Description<input maxLength={1200} value={description} onChange={event=>setDescription(event.target.value)} placeholder="Optional note"/></label>
      <div className="operations-form-footer"><span>Posted entries contribute to BI totals. Amounts remain grouped by currency.</span><button className="primary-button" type="submit" disabled={saving}>{saving?'Saving…':'Save entry'}</button></div>
    </form>}
    {entries.length?<div className="operations-record-list">{entries.map(entry=><article key={entry.id}><span className="operations-record-severity">{entry.entry_type}</span><div className="operations-record-content"><strong>{entry.category} · {Number(entry.amount).toFixed(2)} {entry.currency}</strong><p>{entry.description||'No description recorded.'}</p><small>{entry.entry_date} · {entry.status}{entry.reference?' · '+entry.reference:''}</small></div>{canManage&&<button type="button" className="subtle-button operations-record-action" disabled={statusBusyId===entry.id} onClick={()=>void updateFinanceStatus(entry)}>{statusBusyId===entry.id?'Saving…':entry.status==='draft'?'Post':entry.status==='posted'?'Void':'Reopen'}</button>}</article>)}</div>:<div className="operations-no-records"><Wallet size={20}/><strong>{loading?'Loading ledger…':'No finance entries yet'}</strong><p>Verified MTN MoMo subscription receipts are ingested automatically. Finance managers can add referenced income, expenses, refunds and payroll entries.</p></div>}
  </section>
}

type HrDirectoryPerson = { profile_id:string; display_name:string; account_status:string }
type HrRecord = { id:string; profile_id:string; staff_name:string; job_title:string; department:string; employment_type:string; employment_status:string; start_date:string|null; notes:string }
function HrStaffPanel({canManage}:{canManage:boolean}) {
  const [people,setPeople]=useState<HrDirectoryPerson[]>([])
  const [records,setRecords]=useState<HrRecord[]>([])
  const [loading,setLoading]=useState(true)
  const [saving,setSaving]=useState(false)
  const [showForm,setShowForm]=useState(false)
  const [error,setError]=useState('')
  const [profileId,setProfileId]=useState('')
  const [jobTitle,setJobTitle]=useState('')
  const [department,setDepartment]=useState('')
  const [employmentType,setEmploymentType]=useState('full_time')
  const [employmentStatus,setEmploymentStatus]=useState('active')
  const [startDate,setStartDate]=useState('')
  const [notes,setNotes]=useState('')
  const refresh=useCallback(async()=>{
    if(!supabase)return
    setLoading(true);setError('')
    const [directoryResult,recordsResult]=await Promise.all([
      supabase.rpc('monitor_hr_staff_directory'),
      supabase.from('monitor_hr_staff_records').select('id,profile_id,staff_name,job_title,department,employment_type,employment_status,start_date,notes').order('created_at',{ascending:false}),
    ])
    if(directoryResult.error||recordsResult.error)setError(directoryResult.error?.message||recordsResult.error?.message||'HR records could not be loaded.')
    setPeople((directoryResult.data??[]) as HrDirectoryPerson[])
    setRecords((recordsResult.data??[]) as HrRecord[])
    setLoading(false)
  },[])
  useEffect(()=>{void refresh()},[refresh])
  const save=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault()
    const person=people.find(item=>item.profile_id===profileId)
    if(!supabase||!canManage||!person||!jobTitle.trim()||!department.trim())return
    setSaving(true);setError('')
    const {data:userData,error:userError}=await supabase.auth.getUser()
    if(userError||!userData.user){setError(userError?.message||'Signed-in user could not be verified.');setSaving(false);return}
    const {error:saveError}=await supabase.from('monitor_hr_staff_records').upsert({
      profile_id:profileId,staff_name:person.display_name,job_title:jobTitle.trim(),department:department.trim(),
      employment_type:employmentType,employment_status:employmentStatus,start_date:startDate||null,notes:notes.trim(),
      created_by:userData.user.id,updated_by:userData.user.id,
    },{onConflict:'profile_id'})
    if(saveError)setError(saveError.message)
    else{setShowForm(false);setJobTitle('');setDepartment('');setStartDate('');setNotes('');await refresh()}
    setSaving(false)
  }
  return <section className="operations-special-panel">
    <div className="operations-records-heading"><div><h3>Staff directory & HR records</h3><p>Restricted staff employment records; learner accounts are excluded</p></div>{canManage&&<button className="primary-button" type="button" onClick={()=>setShowForm(value=>!value)}><Plus size={14}/>{showForm?'Close':'Add / update staff record'}</button>}</div>
    {error&&<p className="inline-message error-message">{error}</p>}
    {showForm&&canManage&&<form className="operations-record-form" onSubmit={save}>
      <label>Staff account<select required value={profileId} onChange={event=>setProfileId(event.target.value)}><option value="">Select staff account</option>{people.map(person=><option key={person.profile_id} value={person.profile_id}>{person.display_name} · {person.account_status}</option>)}</select></label>
      <div className="operations-form-row"><label>Job title<input required maxLength={120} value={jobTitle} onChange={event=>setJobTitle(event.target.value)} placeholder="Role / position"/></label><label>Department<input required maxLength={100} value={department} onChange={event=>setDepartment(event.target.value)} placeholder="Department"/></label></div>
      <div className="operations-form-row"><label>Employment type<select value={employmentType} onChange={event=>setEmploymentType(event.target.value)}><option value="full_time">Full time</option><option value="part_time">Part time</option><option value="contract">Contract</option><option value="temporary">Temporary</option><option value="intern">Intern</option></select></label><label>Status<select value={employmentStatus} onChange={event=>setEmploymentStatus(event.target.value)}><option value="active">Active</option><option value="on_leave">On leave</option><option value="suspended">Suspended</option><option value="ended">Ended</option></select></label></div>
      <div className="operations-form-row"><label>Start date<input type="date" value={startDate} onChange={event=>setStartDate(event.target.value)}/></label><label>HR notes<input maxLength={2000} value={notes} onChange={event=>setNotes(event.target.value)} placeholder="Restricted internal notes"/></label></div>
      <div className="operations-form-footer"><span>Each staff member has one HR record. Saving updates that record and writes an HR audit entry.</span><button className="primary-button" type="submit" disabled={saving||!profileId}>{saving?'Saving…':'Save HR record'}</button></div>
    </form>}
    {records.length?<div className="operations-record-list">{records.map(record=><article key={record.id}><span className="operations-record-severity">{record.employment_status.replaceAll('_',' ')}</span><div className="operations-record-content"><strong>{record.staff_name} · {record.job_title}</strong><p>{record.department} · {record.employment_type.replaceAll('_',' ')}{record.start_date?' · Started '+record.start_date:''}</p><small>{record.notes||'No additional HR notes.'}</small></div></article>)}</div>:<div className="operations-no-records"><Users size={20}/><strong>{loading?'Loading HR records…':'No HR records yet'}</strong><p>{people.length} staff profile(s) are available in the HR directory. HR managers can create the employment record for each staff member.</p></div>}
  </section>
}

function InfrastructurePanel() {
  type InfrastructureMetrics = { database_name:string; database_size_bytes:number; active_sessions:number; transactions_committed:number; transactions_rolled_back:number; buffer_cache_hit_percent:number|null; deadlocks:number; statistics_reset_at:string|null; sampled_at:string }
  type ProviderMetric = {name:string;labels:string;value:number}
  const [result,setResult]=useState<{checkedAt:string;records:number;metrics:InfrastructureMetrics}|null>(null)
  const [providerMetrics,setProviderMetrics]=useState<ProviderMetric[]>([])
  const [providerStatus,setProviderStatus]=useState('not_checked')
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const check=useCallback(async()=>{
    if(!supabase)return
    setLoading(true);setError('')
    const [probe,metricsResult,providerResult]=await Promise.all([
      supabase.from('monitor_operations_records').select('id',{count:'exact',head:true}).eq('module','infrastructure'),
      supabase.rpc('monitor_infrastructure_summary'),
      supabase.functions.invoke('monitor-enterprise-integrations',{body:{action:'check_infrastructure'}}),
    ])
    if(probe.error||metricsResult.error)setError(probe.error?.message||metricsResult.error?.message||'Infrastructure metrics could not be read.')
    else setResult({checkedAt:new Date().toISOString(),records:probe.count??0,metrics:metricsResult.data as InfrastructureMetrics})
    if(providerResult.error)setProviderStatus('error')
    else{
      setProviderStatus(providerResult.data?.providerMetrics?.status??'error')
      setProviderMetrics((providerResult.data?.providerMetrics?.values??[]) as ProviderMetric[])
    }
    setLoading(false)
  },[])
  useEffect(()=>{void check()},[check])
  const metrics=result?.metrics
  const sizeMb=Number(metrics?.database_size_bytes??0)/1024/1024
  return <section className="operations-special-panel">
    <div className="operations-records-heading"><div><h3>Infrastructure & database telemetry</h3><p>Live PostgreSQL statistics plus provider-level Prometheus metrics when the Management API is connected</p></div><button className="subtle-button" type="button" onClick={()=>void check()} disabled={loading}>{loading?'Checking…':'Run live checks'}</button></div>
    {error&&<p className="inline-message error-message">{error}</p>}
    <div className="operations-mini-kpis">
      <article><span>Database Data API</span><strong>{loading?'…':error?'Error':'Reachable'}</strong></article>
      <article><span>Database size</span><strong>{loading?'…':metrics?sizeMb.toFixed(1)+' MB':'—'}</strong></article>
      <article><span>Active DB sessions</span><strong>{loading?'…':metrics?Number(metrics.active_sessions).toLocaleString():'—'}</strong></article>
      <article><span>Buffer cache hit</span><strong>{loading?'…':!metrics||metrics.buffer_cache_hit_percent===null?'—':Number(metrics.buffer_cache_hit_percent).toFixed(2)+'%'}</strong></article>
      <article><span>Deadlocks</span><strong>{loading?'…':metrics?Number(metrics.deadlocks).toLocaleString():'—'}</strong></article>
      <article><span>Committed transactions</span><strong>{loading?'…':metrics?Number(metrics.transactions_committed).toLocaleString():'—'}</strong></article>
      <article><span>Rolled-back transactions</span><strong>{loading?'…':metrics?Number(metrics.transactions_rolled_back).toLocaleString():'—'}</strong></article>
      <article><span>Provider metrics API</span><strong>{loading?'…':providerStatus==='connected'?'Connected':providerStatus==='not_configured'?'Not connected':providerStatus==='permission_missing'?'Permission missing':'Unavailable'}</strong></article>
      <article><span>Provider metric series</span><strong>{loading?'…':providerStatus==='connected'?providerMetrics.length:'—'}</strong></article>
    </div>
    {metrics?.sampled_at&&<p className="operations-data-timestamp">PostgreSQL sampled {new Date(metrics.sampled_at).toLocaleString()}{metrics.statistics_reset_at?' · Statistics reset '+new Date(metrics.statistics_reset_at).toLocaleString():''}</p>}
    <div className="operations-records-heading"><div><h3>Provider infrastructure metrics</h3><p>CPU, memory, disk, WAL, connections, I/O and query metrics returned by Supabase</p></div></div>
    {providerMetrics.length?<div className="operations-record-list">{providerMetrics.slice(0,30).map((metric,index)=><article key={metric.name+metric.labels+index}><span className="operations-record-severity">Prometheus</span><div className="operations-record-content"><strong>{metric.name}</strong><p>{metric.value}{metric.labels?' · '+metric.labels:''}</p></div></article>)}</div>:<div className="operations-no-records"><Server size={20}/><strong>{loading?'Loading provider metrics…':providerStatus==='not_configured'?'Provider metrics are not connected':'No provider metric series returned'}</strong><p>Connect a Supabase Management API token with analytics_logs_read permission in Integrations. Provider-level CPU, memory, storage, WAL and connection data remains unavailable until the authenticated metrics endpoint responds.</p></div>}
    <div className="operations-source-boundary"><Server size={18}/><p><strong>Data boundary:</strong> PostgreSQL values above come directly from database statistics. Provider-level values come from the authenticated Supabase Prometheus endpoint. No estimated CPU, memory, network or storage values are displayed.</p></div>
  </section>
}
