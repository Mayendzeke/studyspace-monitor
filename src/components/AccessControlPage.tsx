import { useCallback, useEffect, useMemo, useState } from 'react'
import { KeyRound, RefreshCw, ShieldCheck, Users, UserPlus, UserMinus, LockKeyhole, Mail } from 'lucide-react'
import { supabase } from '../lib/supabase'
import RecruitmentPanel from './RecruitmentPanel'

type Role = { id: string; role_key: string; display_name: string; department: string; description: string }
type Permission = { id: string; permission_key: string; module: string; action: string; description: string }
type Assignment = { user_id: string; role_id: string; assigned_at: string; expires_at: string | null }
type StaffProfile = { id: string; full_name: string | null; preferred_name: string | null; role: string; account_status: string }

async function functionError(reason: unknown, fallback: string) {
  const context = reason && typeof reason === 'object' && 'context' in reason
    ? (reason as { context?: unknown }).context : undefined
  const response = context && typeof context === 'object'
    ? context as { clone?: () => { json?: () => Promise<unknown>; text?: () => Promise<string> }; json?: () => Promise<unknown>; text?: () => Promise<string> }
    : undefined
  const messageFrom = (payload: unknown) => {
    if (!payload || typeof payload !== 'object') return ''
    const record = payload as { error?: unknown; message?: unknown; detail?: unknown }
    for (const value of [record.error, record.message, record.detail]) {
      if (typeof value === 'string' && value.trim()) return value.trim()
    }
    return ''
  }
  if (response) {
    const readable = typeof response.clone === 'function' ? response.clone() : response
    if (typeof readable.json === 'function') {
      try {
        const message = messageFrom(await readable.json())
        if (message) return message
      } catch { /* Try the response text before falling back. */ }
    }
    if (typeof response.clone === 'function') {
      try {
        const copy = response.clone()
        if (typeof copy.text === 'function') {
          const raw = await copy.text()
          if (raw) {
            try {
              const message = messageFrom(JSON.parse(raw))
              if (message) return message
            } catch { /* The server response was not JSON. */ }
          }
        }
      } catch { /* Use the SDK message below. */ }
    }
  }
  const sdkMessage = reason instanceof Error
    ? reason.message
    : reason && typeof reason === 'object' && 'message' in reason && typeof (reason as { message?: unknown }).message === 'string'
      ? (reason as { message: string }).message : ''
  return sdkMessage && !/non-2xx status code/i.test(sdkMessage) ? sdkMessage : fallback
}

export default function AccessControlPage() {
  const [roles,setRoles]=useState<Role[]>([])
  const [permissions,setPermissions]=useState<Permission[]>([])
  const [assignments,setAssignments]=useState<Assignment[]>([])
  const [people,setPeople]=useState<StaffProfile[]>([])
  const [selectedUser,setSelectedUser]=useState('')
  const [selectedRole,setSelectedRole]=useState('support')
  const [inviteName,setInviteName]=useState('')
  const [inviteEmail,setInviteEmail]=useState('')
  const [inviting,setInviting]=useState(false)
  const [statusBusyId,setStatusBusyId]=useState('')
  const [search,setSearch]=useState('')
  const [loading,setLoading]=useState(true)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')

  const refresh=useCallback(async()=>{
    if(!supabase){setError('The shared backend is not configured.');setLoading(false);return}
    setLoading(true);setError('')
    const [roleResult,permissionResult,assignmentResult,peopleResult,accessResult]=await Promise.all([
      supabase.from('main_roles').select('id,role_key,display_name,department,description').order('department').order('display_name'),
      supabase.from('main_permissions').select('id,permission_key,module,action,description').order('module').order('action'),
      supabase.from('main_user_roles').select('user_id,role_id,assigned_at,expires_at'),
      supabase.from('profiles').select('id,full_name,preferred_name,role,account_status').eq('role','staff').order('full_name'),
      supabase.rpc('main_has_permission',{required_permission:'roles.manage'}),
    ])
    if(accessResult.error||accessResult.data!==true){setError('Access control is restricted to the Founder workspace. Your session must have an active AAL2 authenticator and roles.manage permission.');setLoading(false);return}
    const failure=roleResult.error||permissionResult.error||assignmentResult.error||peopleResult.error
    if(failure){setError(failure.message||'Access-control records could not be loaded. Confirm that the Study Space access-control migration has been applied.');setLoading(false);return}
    setRoles((roleResult.data??[]) as Role[])
    setPermissions((permissionResult.data??[]) as Permission[])
    setAssignments((assignmentResult.data??[]) as Assignment[])
    setPeople((peopleResult.data??[]) as StaffProfile[])
    setSelectedUser(current=>current||((peopleResult.data??[])[0]?.id??''))
    setLoading(false)
  },[])

  useEffect(()=>{void refresh()},[refresh])

  const permissionCounts=useMemo(()=>{
    const counts=new Map<string,number>()
    for(const item of assignments)counts.set(item.role_id,(counts.get(item.role_id)??0)+1)
    return counts
  },[assignments])

  const visiblePeople=useMemo(()=>people.filter(person=>{
    const name=(person.preferred_name||person.full_name||'').toLowerCase()
    return name.includes(search.toLowerCase())||person.role.toLowerCase().includes(search.toLowerCase())
  }),[people,search])

  const grant=async()=>{
    if(!supabase||!selectedUser||!selectedRole)return
    setBusy(true);setError('');setNotice('')
    const {error:grantError}=await supabase.rpc('main_assign_role',{target_user_id:selectedUser,target_role_key:selectedRole,expires_at:null})
    if(grantError)setError(grantError.message)
    else{setNotice('Department role assigned. If this account is disabled, activate it separately to restore Monitor sign-in.');await refresh()}
    setBusy(false)
  }

  const inviteStaff=async()=>{
    if(!supabase||!selectedRole)return
    const fullName=inviteName.replace(/\s+/g,' ').trim()
    const email=inviteEmail.trim().toLowerCase()
    if(fullName.length<2||fullName.length>120){setError("Enter the staff member's full name.");return}
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254){setError('Enter a valid work email address.');return}
    const redirectUrl=new URL(window.location.pathname,window.location.origin)
    redirectUrl.search=''
    redirectUrl.hash=''
    setInviting(true);setError('');setNotice('')
    const {data,error:inviteError}=await supabase.functions.invoke('manage-monitor-staff',{body:{email,fullName,roleKey:selectedRole,redirectTo:redirectUrl.toString()}})
    if(inviteError){setError(await functionError(inviteError,'The staff invitation could not be sent. Check the email, full name and department role, then try again. If this email is already registered, select an existing staff profile below. Learner accounts cannot be converted into staff accounts.'))}
    else if(data?.error){setError(String(data.error))}
    else{setNotice(data?.message||'Staff account activated and invitation sent.');setInviteName('');setInviteEmail('');await refresh()}
    setInviting(false)
  }

  const setStaffStatus=async(staffId:string,action:'activate'|'deactivate')=>{
    if(!supabase)return
    if(action==='deactivate'&&!window.confirm('Deactivate this staff account now? New Monitor database access will be blocked immediately.'))return
    setStatusBusyId(staffId);setError('');setNotice('')
    const {data,error:statusError}=await supabase.functions.invoke('manage-monitor-staff',{body:{action,staffId}})
    if(statusError)setError(await functionError(statusError,'The staff account status could not be changed. Refresh access and try again.'))
    else if(data?.error)setError(String(data.error))
    else{setNotice(data?.message||'Staff account status updated.');await refresh()}
    setStatusBusyId('')
  }

  const revoke=async(userId:string,roleKey:string)=>{
    if(!supabase||!window.confirm('Revoke '+roleKey.replaceAll('_',' ')+' access for this staff account?'))return
    setBusy(true);setError('');setNotice('')
    const {error:revokeError}=await supabase.rpc('main_revoke_role',{target_user_id:userId,target_role_key:roleKey})
    if(revokeError)setError(revokeError.message)
    else{setNotice('Role access revoked.');await refresh()}
    setBusy(false)
  }

  const roleForId=(id:string)=>roles.find(role=>role.id===id)
  const permissionsByRole=new Map<string,Permission[]>()
  // The role-permission join is intentionally fetched through the database's
  // permission-aware relation rather than hardcoding role definitions here.
  const [rolePermissionMap,setRolePermissionMap]=useState<Record<string,string[]>>({})
  useEffect(()=>{
    if(!supabase||!roles.length)return
    let active=true
    void supabase.from('main_role_permissions').select('role_id,permission_id').then(({data,error:queryError})=>{
      if(!active||queryError)return
      const map:Record<string,string[]>={}
      for(const row of data??[])(map[row.role_id]??=[]).push(row.permission_id)
      setRolePermissionMap(map)
    })
    return()=>{active=false}
  },[roles])

  for(const role of roles)permissionsByRole.set(role.id,permissions.filter(permission=>(rolePermissionMap[role.id]??[]).includes(permission.id)))

  return <div className="subpage access-control-page">
    <div className="welcome-row">
      <div><div className="eyebrow"><ShieldCheck size={14}/> GOVERNANCE · IDENTITY & ACCESS</div><h1>Access <span>control.</span></h1><p className="page-subtitle">Activate department access, assign staff roles and manage permissions from the Founder workspace. Changes are enforced by the shared database, not just by navigation.</p></div>
      <button className="primary-button" type="button" onClick={()=>void refresh()} disabled={loading}><RefreshCw size={15}/>{loading?'Refreshing…':'Refresh access'}</button>
    </div>
    {error&&<p className="inline-message error-message" role="alert">{error}</p>}
    {notice&&<p className="inline-message success-message" role="status">{notice}</p>}
    <section className="access-control-summary">
      <article><span className="access-summary-icon"><KeyRound size={17}/></span><div><small>REGISTERED ROLES</small><strong>{roles.length}</strong></div></article>
      <article><span className="access-summary-icon"><LockKeyhole size={17}/></span><div><small>DEFINED PERMISSIONS</small><strong>{permissions.length}</strong></div></article>
      <article><span className="access-summary-icon"><Users size={17}/></span><div><small>ROLE ASSIGNMENTS</small><strong>{assignments.length}</strong></div></article>
    </section>
    <section className="panel access-grant-panel">
      <div className="panel-heading"><div><h2>Invite and activate staff</h2><p>Create a staff identity, send a secure invitation and activate its department role from Monitor. Staff identities remain separate from learner and Founder accounts.</p></div><Mail size={18} className="muted-icon"/></div>
      <div className="access-grant-fields access-invite-fields">
        <label>Full name<input value={inviteName} onChange={event=>setInviteName(event.target.value)} placeholder="Staff member name" maxLength={120}/></label>
        <label>Work email<input type="email" value={inviteEmail} onChange={event=>setInviteEmail(event.target.value)} placeholder="staff@example.com" maxLength={254}/></label>
        <label>Department role<select value={selectedRole} onChange={event=>setSelectedRole(event.target.value)}>{roles.filter(role=>role.role_key!=='founder_ceo').map(role=><option key={role.role_key} value={role.role_key}>{role.display_name} · {role.department}</option>)}</select></label>
        <button className="primary-button" type="button" onClick={()=>void inviteStaff()} disabled={inviting||!inviteName.trim()||!inviteEmail.trim()||!selectedRole}>{inviting?'Sending invitation…':'Invite and activate'}</button>
      </div>
      <p className="access-security-note"><ShieldCheck size={14}/> Only the Founder, with an active session and authenticator verification, can create staff accounts. If this email is already registered, select the existing staff profile below. Learner and Founder accounts cannot be converted into staff accounts.</p>
    </section>
    <section className="panel access-grant-panel">
      <div className="panel-heading"><div><h2>Assign department access</h2><p>Select an existing staff profile to change its department role. Learner and Founder accounts are excluded.</p></div><UserPlus size={18} className="muted-icon"/></div>
      <div className="access-grant-fields">
        <label>Staff account<select value={selectedUser} onChange={event=>setSelectedUser(event.target.value)}><option value="">Select a staff account</option>{people.map(person=><option key={person.id} value={person.id}>{person.preferred_name||person.full_name||person.id} · {person.role}</option>)}</select></label>
        <label>Department role<select value={selectedRole} onChange={event=>setSelectedRole(event.target.value)}>{roles.filter(role=>role.role_key!=='founder_ceo').map(role=><option key={role.role_key} value={role.role_key}>{role.display_name} · {role.department}</option>)}</select></label>
        <button className="primary-button" type="button" onClick={()=>void grant()} disabled={busy||!selectedUser||!selectedRole}>{busy?'Saving…':'Assign role'}</button>
      </div>
      <p className="access-security-note"><ShieldCheck size={14}/> Founder privileges cannot be assigned from this form. The database prevents self-assignment and unauthorized Founder promotion.</p>
    </section>
    <RecruitmentPanel />
    <div className="access-control-layout">
      <section className="panel access-roles-panel">
        <div className="panel-heading"><div><h2>Department roles</h2><p>Each role receives a defined permission set.</p></div></div>
        {loading?<div className="classroom-empty">Loading role registry…</div>:roles.map(role=><article className="access-role-row" key={role.id}>
          <div className="access-role-mark"><ShieldCheck size={16}/></div>
          <div className="access-role-copy"><strong>{role.display_name}</strong><span>{role.department} · {permissionsByRole.get(role.id)?.length??0} permissions</span><small>{role.description}</small></div>
          <span className="access-role-count">{permissionCounts.get(role.id)??0} users</span>
        </article>)}
      </section>
      <section className="panel access-people-panel">
        <div className="panel-heading"><div><h2>Staff access assignments</h2><p>Review active department assignments and revoke access when required.</p></div></div>
        <label className="access-search">Find staff<input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search staff accounts"/></label>
        {loading?<div className="classroom-empty">Loading staff access…</div>:visiblePeople.map(person=>{
          const personRoles=assignments.filter(item=>item.user_id===person.id).map(item=>roleForId(item.role_id)).filter((role):role is Role=>Boolean(role))
          return <article className="access-person-row" key={person.id}>
            <div className="access-person-avatar">{(person.preferred_name||person.full_name||'S').slice(0,1).toUpperCase()}</div>
            <div className="access-person-copy"><strong>{person.preferred_name||person.full_name||'Staff account'}</strong><small>{person.role} · {person.account_status}</small><div className="access-role-chips">{personRoles.length?personRoles.map(role=><span key={role.id}>{role.display_name}<button type="button" aria-label={'Revoke '+role.display_name} disabled={busy} onClick={()=>void revoke(person.id,role.role_key)}><UserMinus size={12}/></button></span>):<em>No department role assigned</em>}</div></div>
            <button type="button" className={person.account_status==='active'?'access-staff-deactivate':'access-staff-activate'} disabled={statusBusyId===person.id} onClick={()=>void setStaffStatus(person.id,person.account_status==='active'?'deactivate':'activate')}>{statusBusyId===person.id?'Saving…':person.account_status==='active'?'Deactivate':'Activate'}</button>
          </article>
        })}
        {!loading&&visiblePeople.length===0&&<div className="classroom-empty">No staff profiles match this search.</div>}
      </section>
    </div>
    <section className="panel access-permission-catalog">
      <div className="panel-heading"><div><h2>Permission catalogue</h2><p>Permissions are named independently from roles so new roles can be created without changing application code.</p></div></div>
      <div className="permission-catalog-grid">{permissions.map(permission=><article key={permission.id}><strong>{permission.permission_key}</strong><span>{permission.description}</span></article>)}</div>
    </section>
  </div>
}
