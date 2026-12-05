import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Activity, LockKeyhole, ShieldCheck, Download } from 'lucide-react'
import { supabase } from '../lib/supabase'

type Props = { mode: 'unconfigured' | 'signin' | 'recovery' | 'access'; error: string; onError: (message: string) => void; installAvailable: boolean; onInstall: () => void }

export default function AuthGate({ mode, error, onError, installAvailable, onInstall }: Props) {
  const [screen, setScreen] = useState<'signin' | 'reset' | 'update'>(() => mode === 'recovery' ? 'update' : 'signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [showInstallHelp, setShowInstallHelp] = useState(false)
  const [googleBusy, setGoogleBusy] = useState(false)
  const googleOAuthEnabled = import.meta.env.VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED === 'true'
  const installControl = <div className="auth-install">
    <button type="button" className="auth-link" onClick={() => installAvailable ? onInstall() : setShowInstallHelp(value => !value)}>
      <Download size={15}/> {installAvailable ? 'Install StudySpace Monitor' : 'Add Monitor to this device'}
    </button>
    {showInstallHelp && <div className="auth-footnote" role="status">
      <strong>Install StudySpace Monitor</strong>
      <p><b>Android:</b> open this page in Chrome, tap the three-dot menu (⋮), then choose <b>Install app</b>. If it offers <b>Add to Home screen</b> instead, use that.</p>
      <p><b>iPhone:</b> open in Safari, tap Share, then <b>Add to Home Screen</b>.</p>
    </div>}
  </div>

  useEffect(() => {
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => {
      if (event === 'PASSWORD_RECOVERY') setScreen('update')
    })
    return () => subscription.unsubscribe()
  }, [])

  const signInWithGoogle = async () => {
    if (!supabase || googleBusy || screen !== 'signin') return
    onError('')
    setMessage('')
    setGoogleBusy(true)
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin + window.location.pathname,
          queryParams: { prompt: 'select_account' },
        },
      })
      if (oauthError) throw oauthError
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : 'Google sign-in could not be started.')
      setGoogleBusy(false)
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) return
    onError('')
    setMessage('')
    setBusy(true)
    try {
      if (screen === 'signin') {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (authError) throw authError
      } else if (screen === 'reset') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin + window.location.pathname,
        })
        if (resetError) throw resetError
        setMessage('If this email belongs to an account, Supabase will send a password-reset link.')
      } else {
        if (newPassword.length < 12) throw new Error('Use at least 12 characters for the new password.')
        const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
        if (updateError) throw updateError
        setMessage('Password updated by Supabase Auth. Sign in again with your new password.')
        await supabase.auth.signOut()
        setScreen('signin')
        setPassword('')
        setNewPassword('')
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Authentication failed.')
    } finally {
      setBusy(false)
    }
  }

  if (mode === 'access') return <div className="auth-screen"><section className="auth-card">
    <div className="auth-brand"><div className="brand-mark"><img className="brand-logo-image" src={import.meta.env.BASE_URL + "favicon.svg"} alt="Study Space Monitor"/></div><div className="brand-copy"><strong>Study Space<span>.</span></strong><small>MONITOR</small></div></div>
    <div className="auth-lock-icon"><LockKeyhole size={25}/></div>
    <h1>Monitor access needs verification</h1>
    <p>{error || 'Your saved sign-in is present, but Monitor could not confirm the account permissions.'}</p>
    <p>Your saved sign-in has not been deleted. A temporary connection problem will not sign you out. Retry the access check when your connection is available.</p>
    <button type="button" className="primary-button auth-submit" onClick={() => window.location.reload()}>Retry access check</button>
    <button type="button" className="auth-link" onClick={() => void supabase?.auth.signOut()}>Sign out</button>
    <div className="auth-footnote">Protected Monitor data remains unavailable until the server confirms your active account and role.</div>
  </section></div>

  if (mode === 'unconfigured') return <div className="auth-screen"><section className="auth-card">
    <div className="auth-brand"><div className="brand-mark"><img className="brand-logo-image" src={import.meta.env.BASE_URL + "favicon.svg"} alt="Study Space Monitor"/></div><div className="brand-copy"><strong>Study Space<span>.</span></strong><small>MONITOR</small></div></div>
    {installControl}
    <div className="auth-lock-icon"><LockKeyhole size={25}/></div>
    <h1>Study Space Monitor access is locked</h1>
    <p>Supabase authentication must be configured before the Monitor dashboard can open. This prevents an unprotected public operations console.</p>
    <div className="auth-security-list"><span><ShieldCheck size={16}/> Supabase-managed passwords</span><span><LockKeyhole size={16}/> Active Founder or department role required</span><span><Activity size={16}/> Audited privileged actions</span></div>
    <p className="auth-footnote">Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the deployment environment, then activate the Founder or department staff account through Study Space Monitor. The legacy VITE_SUPABASE_ANON_KEY is accepted only as a fallback.</p>
  </section></div>

  return <div className="auth-screen"><form className="auth-card" onSubmit={submit}>
    <div className="auth-brand"><div className="brand-mark"><img className="brand-logo-image" src={import.meta.env.BASE_URL + "favicon.svg"} alt="Study Space Monitor"/></div><div className="brand-copy"><strong>Study Space<span>.</span></strong><small>MONITOR</small></div></div>
    <div className="auth-lock-icon"><LockKeyhole size={25}/></div>
    <h1>{screen === 'signin' ? 'Monitor sign in' : screen === 'reset' ? 'Reset your password' : 'Choose a new password'}</h1>
    <p>{screen === 'signin' ? 'Sign in with your Study Space Monitor account. Active Founder and department accounts with assigned permissions can open their authorized workspace.' : screen === 'reset' ? 'Supabase Auth will send a secure password-reset link to your registered email.' : 'Set a new password for your Supabase account.'}</p>
    {screen !== 'update' && <label className="studio-field">Work email<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="admin@example.com"/></label>}
    {screen === 'signin' && <label className="studio-field">Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>}
    {screen === 'update' && <label className="studio-field">New password<input type="password" autoComplete="new-password" minLength={12} required value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="At least 12 characters"/></label>}
    {error && <div className="auth-error" role="alert">{error}</div>}
    {message && <div className="auth-success" role="status">{message}</div>}
    <button className="primary-button auth-submit" disabled={busy}>{busy ? 'Please wait…' : screen === 'signin' ? 'Sign in securely' : screen === 'reset' ? 'Send reset link' : 'Update password'}</button>
    {screen === 'signin' && googleOAuthEnabled && <>
      <div className="auth-divider"><span>OR</span></div>
      <button type="button" className="secondary-button auth-submit" onClick={() => void signInWithGoogle()} disabled={busy || googleBusy}>
        <span aria-hidden="true" className="google-mark">G</span>{googleBusy ? 'Connecting to Google…' : 'Continue with Google'}
      </button>
      <p className="auth-footnote">Google sign-in is subject to the same active Monitor role check and mandatory authenticator verification as password sign-in.</p>
    </>}
    {screen === 'signin' ? <button type="button" className="auth-link" onClick={()=>{onError('');setScreen('reset')}}>Forgot password?</button> : <button type="button" className="auth-link" onClick={()=>{onError('');setMessage('');setScreen('signin')}}>Back to sign in</button>}
    <div className="auth-footnote">Passwords and reset tokens are handled by Supabase Auth. This dashboard does not store passwords.</div>
  </form></div>
}
