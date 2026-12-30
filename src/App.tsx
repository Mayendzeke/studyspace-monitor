const ContentStudio = lazy(() => import('./components/ContentStudio'))
const MonitorDocumentsPage = lazy(() => import('./components/MonitorDocumentsPage'))
const MonitorOfflineWorkspace = lazy(() => import('./components/MonitorOfflineWorkspace'))
const ReadingLibraryManager = lazy(() => import('./components/ReadingLibraryManager'))
const BookEditorialReviewPage = lazy(() => import('./components/BookEditorialReviewPage'))
const AnnualSchoolAwardsManager = lazy(() => import('./components/AnnualSchoolAwardsManager'))
const GameContentGovernancePage = lazy(() => import('./components/GameContentGovernancePage'))
const AccessControlPage = lazy(() => import('./components/AccessControlPage'))
const OperationsCenterPage = lazy(() => import('./components/OperationsCenterPage'))
const EducationDirectoryManager = lazy(() => import('./components/EducationDirectoryManager'))
const LearningMaterialReviewQueue = lazy(() => import('./components/LearningMaterialReviewQueue'))
const LabsManagementPage = lazy(() => import('./components/LabsManagementPage'))
const ClassroomStudio = lazy(() => import('./components/ClassroomStudio'))
const MonitorTodaySession = lazy(() => import('./components/MonitorTodaySession'))
const HomeworkBuilder = lazy(() => import('./components/HomeworkBuilder'))
const HomeworkHelpInbox = lazy(() => import('./components/HomeworkHelpInbox'))
const AssessmentReviewQueue = lazy(() => import('./components/AssessmentReviewQueue'))
const StudentAssessmentActivityPage = lazy(() => import('./components/StudentAssessmentActivityPage'))
const LearnerEngagementPage = lazy(() => import('./components/LearnerEngagementPage'))
const LearnersPage = lazy(() => import('./components/LearnersPage'))
const TeacherWeeklyTimetable = lazy(() => import('./components/TeacherWeeklyTimetable'))
const MessagesPage = lazy(() => import('./components/MessagesPage'))
import NotificationPreferencesPanel from './components/NotificationPreferencesPanel'
import StudyspaceNotificationListener from './components/StudyspaceNotificationListener'
const GuardianVerificationPage = lazy(() => import('./components/GuardianVerificationPage'))
const SubscriptionsPage = lazy(() => import('./components/SubscriptionsPage'))
const MiaStudio = lazy(() => import('./components/MiaStudio'))
const TestimonialsInbox = lazy(() => import('./components/TestimonialsInbox'))
import SplashScreen from './components/SplashScreen'
import ConnectionStatus from './components/ConnectionStatus'
import AuthGate from './components/AuthGate'
import AdminMfaGate from './components/AdminMfaGate'
import OfflineDeviceLock from './components/OfflineDeviceLock'
import { clearVerifiedMonitorOfflineIdentity, readVerifiedMonitorOfflineIdentity, saveVerifiedMonitorOfflineIdentity } from './lib/monitorOfflineIdentity'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import type { Session } from '@supabase/supabase-js'
import MiaAvatar from './components/MiaAvatar'
import { runLogoHandoff } from './lib/logoTransition'
import './brand-home-link.css'
import { normalizeEducationStage, normalizeInstitutionType } from './lib/educationPathways'
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import {
  Activity, ArrowUpRight, Award, BookOpen, PenTool, FlaskConical, Link2, Building2, ChevronLeft, PanelLeftClose, Database,
  CheckCircle2, GraduationCap, LayoutDashboard,
  LockKeyhole, Plus, Settings, ShieldCheck,
  SlidersHorizontal, Users, X, KeyRound, Brain, Moon, Grid3X3,
  Clock3, FileText, RefreshCw, TrendingUp, CreditCard, Download, CalendarDays, ShieldAlert, MessageCircle, ClipboardList,
} from 'lucide-react'

type Page = 'Overview' | 'Operations Center' | 'Access control' | "Today's Session" | 'Learners' | 'Labs' | 'Education directory' | 'Timetable' | 'Messages' | 'Guardian verification' | 'Subscriptions' | 'MIΛ' | 'Content Studio' | 'Reading Library' | 'Book Editorial Review' | 'Annual Awards' | 'Game Content' | 'Learning materials' | 'Classroom Studio' | 'Access PINs' | 'Academic progress' | 'Learning engagement' | 'Student activity' | 'Testimonials' | 'Documents' | 'Offline Workbench' | 'Settings'
type Theme = 'light' | 'dark'
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

const navigation: { label: Page; icon: typeof LayoutDashboard }[] = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Operations Center', icon: Activity },
  { label: 'Access control', icon: ShieldCheck },
  { label: "Today's Session", icon: CalendarDays },
  { label: 'Learners', icon: Users },
  { label: 'Guardian verification', icon: ShieldCheck },
  { label: 'Learning materials', icon: BookOpen },
  { label: 'Classroom Studio', icon: BookOpen },
  { label: 'Labs', icon: FlaskConical },
  { label: 'Content Studio', icon: PenTool },
  { label: 'Reading Library', icon: BookOpen },
  { label: 'Book Editorial Review', icon: ShieldCheck },
  { label: 'Annual Awards', icon: Award },
  { label: 'Game Content', icon: ClipboardList },
  { label: 'Education directory', icon: Building2 },
  { label: 'Timetable', icon: CalendarDays },
  { label: 'Academic progress', icon: Activity },
  { label: 'Learning engagement', icon: Activity },
  { label: 'Student activity', icon: ClipboardList },
  { label: 'Messages', icon: MessageCircle },
  { label: 'MIΛ', icon: GraduationCap },
  { label: 'Access PINs', icon: KeyRound },
  { label: 'Subscriptions', icon: CreditCard },
  { label: 'Testimonials', icon: Users },
  { label: 'Documents', icon: FileText },
  { label: 'Offline Workbench', icon: FileText },
  { label: 'Settings', icon: Settings },
]

const navigationGroups:{title:string;labels:Page[]}[]=[
  {title:"HOME",labels:["Overview","Operations Center","Today's Session"]},
  {title:"PEOPLE",labels:["Learners","Guardian verification","Subscriptions","Access PINs"]},
  {title:"ACADEMICS",labels:["Learning materials","Classroom Studio","Labs","Content Studio","Reading Library","Book Editorial Review","Annual Awards","Game Content","Education directory","Timetable","MIΛ"]},
  {title:"INSIGHTS",labels:["Academic progress","Learning engagement","Student activity"]},
  {title:"MESSAGES",labels:["Messages","Testimonials"]},
  {title:"ADMIN",labels:["Access control","Settings","Documents","Offline Workbench"]},
]

async function describeFunctionError(reason: unknown, fallback: string): Promise<string> {
  const context = reason && typeof reason === 'object' && 'context' in reason
    ? (reason as { context?: unknown }).context
    : undefined

  if (context instanceof Response) {
    const status = context.status
    try {
      const payload = await context.clone().json() as { error?: unknown; message?: unknown }
      const detail = typeof payload.error === 'string'
        ? payload.error
        : typeof payload.message === 'string' ? payload.message : ''
      if (detail) return `${detail} (HTTP ${status})`
    } catch {
      try {
        const detail = (await context.clone().text()).trim().slice(0, 240)
        if (detail) return `${detail} (HTTP ${status})`
      } catch {
        // Keep the HTTP status even when the response body cannot be read.
      }
    }
    return `The server rejected the request (HTTP ${status}).`
  }

  return reason instanceof Error ? reason.message : fallback
}

function App() {
  const [page, setPage] = useState<Page>('Overview')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [sidebarCollapsed,setSidebarCollapsed] = useState(()=>{try{return localStorage.getItem("studyspace-monitor-sidebar-collapsed")==="true"}catch{return false}})
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [splashElapsed, setSplashElapsed] = useState(false)
  const [splashDelayElapsed, setSplashDelayElapsed] = useState(false)
  const [adminCheckComplete, setAdminCheckComplete] = useState(false)
  const [mfaCheckComplete, setMfaCheckComplete] = useState(false)
  const [isOnline, setIsOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine)
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [installHelpOpen, setInstallHelpOpen] = useState(false)
  const [installBannerDismissed, setInstallBannerDismissed] = useState(false)
  const [isStandalone, setIsStandalone] = useState(() => typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone)))
  const [adminAllowed, setAdminAllowed] = useState(false)
  const [isFounder, setIsFounder] = useState(false)
  const [founderCheckComplete, setFounderCheckComplete] = useState(false)
  const [mfaVerified, setMfaVerified] = useState(false)
  const [adminLoading, setAdminLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [passwordRecovery, setPasswordRecovery] = useState(false)
  const [adminName, setAdminName] = useState('Mr Zwane')
  const [canManageRoles, setCanManageRoles] = useState(false)
  const adminInitials = adminName.trim().split(/\s+/).map(part => part.charAt(0)).join('').slice(0, 2).toUpperCase() || 'AD'
  const handleMfaVerified = useCallback(() => setMfaVerified(true), [])

  useEffect(()=>{
    try{localStorage.setItem("studyspace-monitor-sidebar-collapsed",String(sidebarCollapsed))}catch{/* Keep the current workspace preference for this session. */}
  },[sidebarCollapsed])

  useEffect(() => {
    const updateOnline = () => setIsOnline(navigator.onLine)
    window.addEventListener("offline", updateOnline)
    window.addEventListener("online", updateOnline)
    return () => {
      window.removeEventListener("offline", updateOnline)
      window.removeEventListener("online", updateOnline)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => setSplashDelayElapsed(true), 10_000)
    return () => window.clearTimeout(timer)
  }, [])

  const splashDestinationReady = !authLoading && (
    passwordRecovery ||
    !isSupabaseConfigured ||
    !supabase ||
    !session ||
    (adminCheckComplete && !adminLoading && mfaCheckComplete)
  )

  useEffect(() => {
    if (!splashDelayElapsed || !splashDestinationReady || splashElapsed) return
    runLogoHandoff(() => setSplashElapsed(true))
  }, [splashDelayElapsed, splashDestinationReady, splashElapsed])

  useEffect(() => {
    const displayMode = window.matchMedia('(display-mode: standalone)')
    const updateDisplayMode = () => setIsStandalone(displayMode.matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone))
    updateDisplayMode()
    displayMode.addEventListener('change', updateDisplayMode)
    return () => displayMode.removeEventListener('change', updateDisplayMode)
  }, [])

  useEffect(() => {
    const captureInstall = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPromptEvent); setInstallBannerDismissed(false) }
    const installed = () => { setInstallPrompt(null); setInstallHelpOpen(false); setInstallBannerDismissed(true); setIsStandalone(true) }
    window.addEventListener('beforeinstallprompt', captureInstall)
    window.addEventListener('appinstalled', installed)
    return () => { window.removeEventListener('beforeinstallprompt', captureInstall); window.removeEventListener('appinstalled', installed) }
  }, [])

  useEffect(() => {
    const openClassroom = () => { setPage('Classroom Studio'); setMobileOpen(false) }
    const openHomework = () => { setPage('Classroom Studio'); setMobileOpen(false) }
    window.addEventListener('studyspace-open-classroom-studio', openClassroom)
    window.addEventListener('studyspace-open-homework-builder', openHomework)
    return () => {
      window.removeEventListener('studyspace-open-classroom-studio', openClassroom)
      window.removeEventListener('studyspace-open-homework-builder', openHomework)
    }
  }, [])

  // The mobile workspace has a single document scroll lock shared by the drawer
  // and install dialog. Keeping one owner avoids stale "hidden" values when
  // overlay states change in the same React render.
  useEffect(() => {
    if (!mobileOpen && !installHelpOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [mobileOpen, installHelpOpen])

  useEffect(() => {
    if (!mobileOpen) return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMobileOpen(false) }
    const closeOnBack = () => setMobileOpen(false)
    window.addEventListener('keydown', closeOnEscape)
    window.addEventListener('popstate', closeOnBack)
    return () => { window.removeEventListener('keydown', closeOnEscape); window.removeEventListener('popstate', closeOnBack) }
  }, [mobileOpen])

  useEffect(() => {
    if (!installHelpOpen) return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setInstallHelpOpen(false) }
    window.addEventListener('keydown', closeOnEscape)
    return () => { window.removeEventListener('keydown', closeOnEscape) }
  }, [installHelpOpen])

  const installMonitor = async () => {
    setMobileOpen(false)
    if (isStandalone || !installPrompt) { setInstallHelpOpen(true); return }
    await installPrompt.prompt()
    const choice = await installPrompt.userChoice
    setInstallPrompt(null)
    if (choice.outcome === 'accepted') setIsStandalone(true)
    if (choice.outcome === 'dismissed') setInstallBannerDismissed(true)
  }

  const theme: Theme = 'dark'

  useEffect(() => {
    document.documentElement.dataset.theme = 'dark'
    document.documentElement.style.colorScheme = 'dark'
    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (themeMeta) themeMeta.content = '#0A1931'
    try { localStorage.setItem('studyspace-monitor-theme', 'dark') } catch { /* Dark mode remains active for this session. */ }
  }, [])

  useEffect(() => {
    if (!supabase) { setAuthLoading(false); return }
    let alive = true
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return
      if (error) setAuthError(error.message)
      setSession(data.session)
      setAuthLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true)
      if (event === 'SIGNED_OUT') clearVerifiedMonitorOfflineIdentity()
      if (nextSession?.user.id) {
        const previousOfflineIdentity = readVerifiedMonitorOfflineIdentity()
        if (previousOfflineIdentity && previousOfflineIdentity.userId !== nextSession.user.id) {
          clearVerifiedMonitorOfflineIdentity()
        }
      }
      if (!nextSession) { setAdminAllowed(false); setMfaVerified(false); setPasswordRecovery(false) }
    })
    return () => { alive = false; subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (!supabase || !session) {
      setAdminAllowed(false)
      setIsFounder(false)
      setAdminLoading(false)
      setAdminCheckComplete(true)
      return
    }
    // A failed/offline request is not evidence that the account was revoked.
    // Keep the local Founder snapshot intact until a real online check can run.
    if (!isOnline || !navigator.onLine) {
      setAdminLoading(false)
      setAdminCheckComplete(true)
      return
    }
    let alive = true
    setAdminCheckComplete(false)
    setAdminLoading(true)
    supabase.from('profiles').select('role,account_status,preferred_name,full_name').eq('id', session.user.id).single().then(async ({ data, error }) => {
      if (!alive) return
      if (!navigator.onLine) {
        setAdminLoading(false)
        setAdminCheckComplete(true)
        return
      }
      if (error || data?.account_status !== 'active') {
        clearVerifiedMonitorOfflineIdentity()
        setAuthError('This account is not active for Study Space Monitor. Ask the Founder to activate the staff account.')
        setAdminAllowed(false)
        setIsFounder(false)
      } else {
        const { data: hasMonitorRole, error: roleError } = await supabase!.rpc('main_has_active_monitor_role')
        if (roleError || hasMonitorRole !== true) {
          clearVerifiedMonitorOfflineIdentity()
          setAuthError(roleError ? 'Monitor access could not be verified. Please retry. If this continues, contact the Founder.' : 'This account has no active Study Space Monitor role.')
          setAdminAllowed(false)
          setIsFounder(false)
          // A role-verification failure must not destroy a valid saved login.
          // Keep the Supabase session so the user can retry the access check.
        } else {
          // Resolve the Founder identity during the initial account check so
          // the UI never briefly classifies the active admin profile as staff.
          // Protected data/actions remain gated by AAL2 and main_has_permission.
          const founderIdentity = data.role === 'admin'
          setAdminName(founderIdentity ? 'Mr Zwane' : (data.preferred_name || data.full_name || 'Staff member'))
          setIsFounder(founderIdentity)
          setAdminAllowed(true)
          setAuthError('')
        }
      }
      setAdminLoading(false)
      setAdminCheckComplete(true)
    })
    return () => { alive = false }
  }, [session, isOnline])

  useEffect(() => {
    if (!supabase || !session || !adminAllowed || !mfaVerified) {
      setFounderCheckComplete(false)
      return
    }
    // Offline mode keeps only the last locally verified identity; live founder
    // privileges must be revalidated after connectivity returns.
    if (!isOnline || !navigator.onLine) return
    const client = supabase
    let alive = true
    setFounderCheckComplete(false)
    void Promise.all([
      client.rpc('main_is_founder'),
      client.from('profiles').select('role,account_status,preferred_name,full_name').eq('id', session.user.id).single(),
    ]).then(([founderResult, profileResult]) => {
      if (!alive) return
      if (!navigator.onLine) return
      const profile = profileResult.data
      const activeAdminProfile = !profileResult.error && profile?.account_status === 'active' && profile?.role === 'admin'
      // In this RBAC model, department accounts use role=staff; role=admin is
      // reserved for the Founder. This is identity/navigation only. Every
      // protected operation still checks AAL2 through main_has_permission/RLS.
      const founder = founderResult.data === true || activeAdminProfile
      setIsFounder(founder)
      if (founder) {
        setAdminName('Mr Zwane')
        setAuthError('')
        setPage(current => current === 'Operations Center' ? 'Overview' : current)
      } else {
        clearVerifiedMonitorOfflineIdentity()
        setAdminName(profile?.preferred_name || profile?.full_name || 'Staff member')
        setPage('Operations Center')
        if (founderResult.error) {
          setAuthError('Founder access could not be fully verified. Protected access remains locked until the role check succeeds.')
        }
      }
      setFounderCheckComplete(true)
    }).catch(() => {
      if (!alive) return
      clearVerifiedMonitorOfflineIdentity()
      setAuthError('We could not confirm your Monitor role. Refresh the page and try again. Your access has not changed.')
      setFounderCheckComplete(true)
    })
    return () => { alive = false }
  }, [session, adminAllowed, mfaVerified, isOnline])

  useEffect(() => {
    if (!supabase || !session || !mfaVerified) {
      setCanManageRoles(false)
      return
    }
    let alive = true
    void supabase.rpc('main_has_permission', { required_permission: 'roles.manage' }).then(({ data, error }) => {
      if (alive) setCanManageRoles(!error && data === true)
    })
    return () => { alive = false }
  }, [session, mfaVerified])

  useEffect(() => {
    if (!supabase || !session) {
      setMfaVerified(false)
      setMfaCheckComplete(true)
      return
    }
    let alive = true
    setMfaVerified(false)
    setMfaCheckComplete(false)
    supabase.auth.mfa.getAuthenticatorAssuranceLevel().then(({ data, error }) => {
      if (!alive) return
      const verified = !error && data.currentLevel === 'aal2'
      setMfaVerified(verified)
      if (!verified) clearVerifiedMonitorOfflineIdentity()
      setMfaCheckComplete(true)
    }).catch(() => {
      if (alive) {
        clearVerifiedMonitorOfflineIdentity()
        setMfaCheckComplete(true)
      }
    })
    return () => { alive = false }
  }, [session]);

  useEffect(() => {
    if (!session?.user.id || !adminAllowed || !mfaVerified || !founderCheckComplete || !isFounder) return
    try { saveVerifiedMonitorOfflineIdentity(session.user.id) }
    catch (reason) { console.warn('Monitor offline identity could not be saved on this device.', reason) }
  }, [session?.user.id, adminAllowed, mfaVerified, founderCheckComplete, isFounder])

  useEffect(() => {
    if (!supabase || !session || !adminAllowed || !mfaVerified) return
    const navigationEntry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    void supabase.rpc('monitor_capture_client_telemetry', {
      p_event_type: 'page_load',
      p_route: page,
      p_duration_ms: navigationEntry ? Math.min(120000, Math.max(0, Math.round(navigationEntry.duration))) : null,
      p_detail: null,
    }).then(({ error }) => {
      if (error) console.warn('Monitor page-load telemetry was not accepted.')
    })
  }, [session?.user.id, adminAllowed, mfaVerified])

  useEffect(() => {
    if (!supabase || !session || !adminAllowed || !mfaVerified) return
    void supabase.rpc('monitor_capture_client_telemetry', {
      p_event_type: 'navigation',
      p_route: page,
      p_duration_ms: null,
      p_detail: null,
    }).then(({ error }) => {
      if (error) console.warn('Monitor navigation telemetry was not accepted.')
    })
  }, [session?.user.id, adminAllowed, mfaVerified, page])

  useEffect(() => {
    if (!supabase || !session || !adminAllowed || !mfaVerified) return
    let checking = false
    const verifyActiveAccess = async () => {
      if (checking) return
      checking = true
      const [{ data: profile, error: profileError }, { data: access, error: accessError }] = await Promise.all([
        supabase!.from('profiles').select('account_status').eq('id', session.user.id).maybeSingle(),
        supabase!.rpc('main_has_permission', { required_permission: 'monitor.access' }),
      ])
      checking = false
      // A temporary network/RPC failure must never destroy a valid persisted
      // login. Only block the workspace when the server definitively confirms
      // that the account is inactive or the Monitor permission was revoked.
      if (profileError || accessError) {
        setAuthError('Monitor access could not be rechecked because the service is temporarily unavailable. Your sign-in has been kept; retry when the connection is restored.')
        return
      }
      if (!profile || profile.account_status !== 'active' || access !== true) {
        setAdminAllowed(false)
        setAuthError('Monitor access is inactive or has been revoked. Your sign-in is preserved, but protected workspace access is blocked. Contact the Founder.')
      }
    }
    const interval = window.setInterval(() => void verifyActiveAccess(), 30000)
    window.addEventListener('focus', verifyActiveAccess)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', verifyActiveAccess)
    }
  }, [session?.user.id, adminAllowed, mfaVerified])

  useEffect(() => {
    if (!supabase || !session || !adminAllowed || !mfaVerified) return
    const recordClientError = () => {
      void supabase?.rpc('monitor_capture_client_telemetry', {
        p_event_type: 'client_error',
        p_route: page,
        p_duration_ms: null,
        p_detail: null,
      })
    }
    const recordUnhandledRejection = () => {
      void supabase?.rpc('monitor_capture_client_telemetry', {
        p_event_type: 'unhandled_rejection',
        p_route: page,
        p_duration_ms: null,
        p_detail: 'Unhandled promise rejection',
      })
    }
    window.addEventListener('error', recordClientError)
    window.addEventListener('unhandledrejection', recordUnhandledRejection)
    return () => {
      window.removeEventListener('error', recordClientError)
      window.removeEventListener('unhandledrejection', recordUnhandledRejection)
    }
  }, [session?.user.id, adminAllowed, mfaVerified, page])

  useEffect(() => {
    if (!mobileOpen) return
    const drawer = document.getElementById('monitor-navigation-drawer')
    const trigger = document.querySelector<HTMLElement>('.monitor-mobile-app-bar [aria-controls="monitor-navigation-drawer"]')
    const getFocusable = () => Array.from(drawer?.querySelectorAll<HTMLElement>(
      'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
    ) ?? []).filter(element => element.getAttribute('aria-hidden') !== 'true')
    getFocusable()[0]?.focus()
    const closeOnKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setMobileOpen(false)
        return
      }
      if (event.key !== 'Tab') return
      const focusable = getFocusable()
      if (!focusable.length) {
        event.preventDefault()
        drawer?.focus()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && (document.activeElement === first || !drawer?.contains(document.activeElement))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (document.activeElement === last || !drawer?.contains(document.activeElement))) {
        event.preventDefault()
        first.focus()
      }
    }
    const closeOnBack = () => setMobileOpen(false)
    window.addEventListener('keydown', closeOnKeyDown)
    window.addEventListener('popstate', closeOnBack)
    return () => {
      window.removeEventListener('keydown', closeOnKeyDown)
      window.removeEventListener('popstate', closeOnBack)
      if (trigger?.isConnected) trigger.focus()
    }
  }, [mobileOpen])

  const navigate = (next: Page) => {
    if (!isFounder && next !== 'Operations Center') return
    setPage(next)
    setMobileOpen(false)
  }

  if (!isOnline) {
    const offlineIdentity = readVerifiedMonitorOfflineIdentity()
    return <OfflineDeviceLock appId="monitor" userId={offlineIdentity?.userId ?? null} displayName={adminName} theme={theme}>
      <Suspense fallback={<SplashScreen theme={theme} displayName={adminName} />}>
        {offlineIdentity ? <MonitorOfflineWorkspace key={offlineIdentity.userId} theme={theme} offline ownerId={offlineIdentity.userId} onReconnect={() => window.location.reload()} /> : null}
      </Suspense>
    </OfflineDeviceLock>
  }
  if (!splashElapsed || !splashDestinationReady) return <SplashScreen theme={theme} displayName={adminName} />
  if (passwordRecovery) return <AuthGate mode="recovery" error={authError} onError={setAuthError} installAvailable={Boolean(installPrompt)} onInstall={() => void installMonitor()} />
  if (!isSupabaseConfigured || !supabase) return <AuthGate mode="unconfigured" error="" onError={setAuthError} installAvailable={Boolean(installPrompt)} onInstall={() => void installMonitor()} />
  if (authLoading || adminLoading) return <SplashScreen theme={theme} displayName={adminName} />
  if (!session) return <AuthGate mode="signin" error={authError} onError={setAuthError} installAvailable={Boolean(installPrompt)} onInstall={() => void installMonitor()} />
  if (!adminAllowed) return <AuthGate mode="access" error={authError || 'Your saved sign-in is present, but Monitor access could not be confirmed.'} onError={setAuthError} installAvailable={Boolean(installPrompt)} onInstall={() => void installMonitor()} />
  if (!mfaVerified) return <AdminMfaGate theme={theme} displayName={adminName} onVerified={handleMfaVerified} />
  if (!founderCheckComplete) return <SplashScreen theme={theme} displayName={adminName} />

  return (
    <div className={"app-shell"+(sidebarCollapsed?" app-shell-sidebar-collapsed":"")} data-theme={theme}>
      <ConnectionStatus />
      <header className="monitor-mobile-app-bar" aria-label="Study Space Monitor mobile header">
        <button type="button" className="monitor-mobile-home" onClick={() => navigate(isFounder ? 'Overview' : 'Operations Center')} aria-label="Study Space Monitor home">
          <img src={import.meta.env.BASE_URL + "favicon.svg"} alt="" />
          <span><strong>Study Space</strong><small>MONITOR</small></span>
        </button>
        <button type="button" className="monitor-mobile-sections" aria-label="All sections" title="All sections" aria-expanded={mobileOpen} aria-controls="monitor-navigation-drawer" onClick={() => setMobileOpen(value => !value)}>
          <Grid3X3 size={20}/><span>All sections</span>
        </button>
      </header>
      {!isStandalone && !installBannerDismissed && <div className="mobile-install-banner" role="region" aria-label="Install Study Space Monitor">
        <div className="mobile-install-copy"><strong>Install Monitor</strong><span>Keep your workspace in its own app window.</span></div>
        <button type="button" className="mobile-install-cta" onClick={() => void installMonitor()}>{installPrompt ? "Install" : "Steps"}</button>
        <button type="button" className="mobile-install-dismiss" aria-label="Dismiss install prompt" onClick={() => setInstallBannerDismissed(true)}><X size={17}/></button>
      </div>}
      {mobileOpen && <button className="mobile-scrim" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}
      <aside id="monitor-navigation-drawer" role={mobileOpen ? 'dialog' : undefined} aria-modal={mobileOpen ? true : undefined} aria-label="Monitor navigation" tabIndex={mobileOpen ? -1 : undefined} className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <button type="button" className="brand-home-link monitor-brand-home-link" onClick={() => navigate(isFounder ? 'Overview' : 'Operations Center')} aria-label="Go to Study Space Monitor home" title="Home">
            <span className="brand-mark"><img className="brand-logo-image" src={import.meta.env.BASE_URL + "favicon.svg"} alt=""/></span>
            <span className="brand-copy"><strong>Study Space</strong><small>MONITOR</small></span>
          </button>
          <button type="button" className="desktop-sidebar-toggle monitor-sidebar-panel-toggle" aria-label={sidebarCollapsed ? 'Expand left navigation' : 'Collapse left navigation'} title={sidebarCollapsed ? 'Expand left navigation' : 'Collapse left navigation'} aria-expanded={!sidebarCollapsed} aria-controls="monitor-navigation-drawer" onClick={() => setSidebarCollapsed(value => !value)}>
            <PanelLeftClose size={18} className={sidebarCollapsed ? "is-collapsed" : ""}/>
          </button>
          <button type="button" className="icon-button sidebar-close" aria-label="Close navigation" title="Close navigation" onClick={() => setMobileOpen(false)}><ChevronLeft size={20}/></button>
        </div>
        <div className="nav-label">{isFounder ? 'COMMAND CENTER' : 'DEPARTMENT WORKSPACE'}</div>
        <nav className="main-nav" aria-label="Main navigation">
          {navigationGroups.map(group=>{
            const items=navigation.filter(item=>group.labels.includes(item.label) && (isFounder || item.label === 'Operations Center') && (item.label!=='Access control'||canManageRoles));
            return items.length ? <section className="monitor-nav-group" key={group.title}>
              <div className="nav-group-label">{group.title}</div>
              {items.map(({label,icon:Icon})=><button type="button" key={label} className={`nav-item ${page===label?"active":""}`} aria-label={label} title={label} aria-current={page===label?"page":undefined} onClick={()=>navigate(label)}>
                {label === 'MIΛ' ? <MiaAvatar size={18}/> : <Icon size={18} strokeWidth={1.9}/>}<span>{label}</span>
              </button>)}
            </section> : null;
          })}
        </nav>
        <div className="sidebar-bottom">
          <button type="button" className="monitor-sidebar-profile" onClick={() => navigate(isFounder ? 'Settings' : 'Operations Center')} aria-label="Open account profile and settings" title={adminName}>
            <span className="profile-avatar" aria-hidden="true">{adminInitials}</span>
            <span className="profile-copy"><strong>{adminName}</strong><small>{isFounder ? 'Founder · full platform authority' : 'Active department account'}</small></span>
          </button>
          <button type="button" className="nav-item monitor-sidebar-install" aria-label={isStandalone ? 'Installed' : 'Install app'} onClick={() => void installMonitor()}><Download size={18}/><span>{installPrompt ? 'Install Studyspace Monitor' : 'Install / add to device'}</span></button>
          <button type="button" className="nav-item monitor-sidebar-signout" aria-label="Sign out" title="Sign out" onClick={() => void supabase?.auth.signOut()}><LockKeyhole size={18}/><span>Sign out</span></button>
        </div>
      </aside>

      {isFounder && <StudyspaceNotificationListener />}
      <main className="main-area">
        <div className="content-wrap ss-motion-reveal">
          <Suspense fallback={<div className="workspace-route-loading" role="status" aria-live="polite"><span className="workspace-route-loading-mark" aria-hidden="true"/><span>Opening workspace…</span></div>}>
          {isFounder && page === 'Overview' && <Overview navigate={navigate} supabaseConfigured={isSupabaseConfigured} />}
          {page === 'Operations Center' && <OperationsCenterPage />}
          {isFounder && page === 'Access control' && canManageRoles && <AccessControlPage />}
          {isFounder && page === "Today's Session" && <MonitorTodaySession onCreateLesson={() => navigate('Classroom Studio')} />}
          {isFounder && page === 'Learners' && <LearnersPage onCreatePin={() => navigate('Access PINs')} />}
          {isFounder && page === 'Labs' && <LabsManagementPage />}
          {isFounder && page === 'Timetable' && <TeacherWeeklyTimetable />}
          {isFounder && page === 'Messages' && <MessagesPage onOpenHomework={() => setPage('Classroom Studio')} />}
          {isFounder && page === 'Guardian verification' && <GuardianVerificationPage />}
          {isFounder && page === 'Subscriptions' && <SubscriptionsPage />}
          {isFounder && page === 'MIΛ' && <MiaStudio />}
          {isFounder && page === 'Content Studio' && <ContentStudio />}
          {isFounder && page === 'Reading Library' && <ReadingLibraryManager />}
          {isFounder && page === 'Book Editorial Review' && <BookEditorialReviewPage />}
          {isFounder && page === 'Annual Awards' && <AnnualSchoolAwardsManager />}
          {isFounder && page === 'Game Content' && <GameContentGovernancePage />}
          {isFounder && page === 'Learning materials' && <LearningMaterialReviewQueue />}
          {isFounder && page === 'Classroom Studio' && <><ClassroomStudio /><HomeworkBuilder /><HomeworkHelpInbox /><AssessmentReviewQueue /></>}
          {isFounder && page === 'Access PINs' && <PinPage />}
          {isFounder && page === 'Academic progress' && <AcademicProgressPage />}
          {isFounder && page === 'Learning engagement' && <LearnerEngagementPage />}
          {isFounder && page === 'Student activity' && <StudentAssessmentActivityPage />}
          {isFounder && page === 'Testimonials' && <TestimonialsInbox />}
          {isFounder && page === 'Documents' && <MonitorDocumentsPage />}
          {isFounder && page === 'Offline Workbench' && session?.user.id && <MonitorOfflineWorkspace key={session.user.id} theme={theme} ownerId={session.user.id} />}
          {isFounder && page === 'Education directory' && <EducationDirectoryManager />}
          {isFounder && page === 'Settings' && <SettingsPage supabaseConfigured={isSupabaseConfigured} onOpenTimetable={() => navigate('Timetable')} />}
          </Suspense>
          <footer className="platform-legal-footer">Study Space, a Λ Consortium company</footer>
        </div>
      </main>
      <nav className="monitor-mobile-bottom-nav" aria-label="Monitor primary navigation" style={{gridTemplateColumns:isFounder?'repeat(5,minmax(0,1fr))':'repeat(1,minmax(0,1fr))'}}>
        {(isFounder ? [
          {label:"Home",page:"Overview" as Page,icon:LayoutDashboard},
          {label:"Learners",page:"Learners" as Page,icon:Users},
          {label:"Today",page:"Today's Session" as Page,icon:CalendarDays},
          {label:"MIΛ",page:"MIΛ" as Page,icon:GraduationCap},
          {label:"Profile",page:"Settings" as Page,icon:Settings},
        ] : [
          {label:"Operations",page:"Operations Center" as Page,icon:Activity},
        ]).map(item=><button type="button" key={item.label} className={"monitor-mobile-bottom-item"+(page===item.page?" active":"")} aria-current={page===item.page?"page":undefined} onClick={()=>navigate(item.page)}>
          {item.page === 'MIΛ' ? <MiaAvatar size={20}/> : <item.icon size={20}/>}<span>{item.label}</span>
        </button>)}
      </nav>
      {installHelpOpen && <div className="monitor-install-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setInstallHelpOpen(false) }}><section className="monitor-install-dialog" role="dialog" aria-modal="true" aria-labelledby="monitor-install-title"><header><div><span className="eyebrow">STUDYSPACE MONITOR</span><h2 id="monitor-install-title">{isStandalone ? 'Monitor is installed' : 'Install on your device'}</h2><p>{isStandalone ? 'This page is already running in its standalone app window. Your Monitor sign-in and MFA remain required.' : 'Use Monitor like an app, with its own icon and app window. Your administrator sign-in and MFA remain required.'}</p></div><button type="button" className="icon-button" onClick={() => setInstallHelpOpen(false)} aria-label="Close install instructions"><X size={18}/></button></header><div className="monitor-install-instructions"><article><strong>Android · Chrome</strong><p>On Android, open this exact Monitor address in Chrome, open the browser menu and choose <b>Install app</b>. Do not choose <b>Create shortcut</b>. When the menu only offers a shortcut, that browser/device is not offering a full standalone PWA install; try current Chrome or Samsung Internet on a supported device. The web app cannot turn a browser shortcut into a native Android package.</p></article><article><strong>Windows · Chrome or Edge</strong><p>Use the install icon in the address bar, or open the browser menu and choose <b>Install Studyspace Monitor</b>.</p></article><article><strong>iPhone / iPad · Safari</strong><p>Tap <b>Share</b>, choose <b>Add to Home Screen</b>, then confirm.</p></article><article><strong>Mac · Chrome or Safari</strong><p>In Chrome use <b>Install page as app</b>. In supported Safari versions, use <b>File → Add to Dock</b>.</p></article></div><footer><span>The app shell and Offline Workbench are available offline after the first successful visit. Learner records, uploads, notifications, publishing and MFA checks still require an internet connection.</span><button type="button" className="primary-button" onClick={() => setInstallHelpOpen(false)}>Got it</button></footer></section></div>}
    </div>
  )
}


function NotificationCenter() {
  type ActivityItem = { id: number; event_type: string; created_at: string };
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!supabase) {
      setError("Notifications are unavailable because Studyspace is not connected.");
      setLoaded(true);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const { data, error: queryError } = await supabase
        .from("audit_events")
        .select("id,event_type,created_at")
        .order("created_at", { ascending: false })
        .limit(8);
      if (queryError) throw queryError;
      setItems((data ?? []) as ActivityItem[]);
      setLoaded(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Recent activity could not be loaded.");
      setLoaded(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  return (
    <section className="panel settings-card monitor-recent-activity" aria-labelledby="monitor-recent-activity-title">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">ACTIVITY FEED</span>
          <h2 id="monitor-recent-activity-title">Recent activity</h2>
          <p>Latest events recorded by Study Space across the platform.</p>
        </div>
        <button type="button" className="secondary-button" onClick={() => void refresh()} disabled={loading}>
          <RefreshCw size={15}/>{loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>
      {error && <p className="notification-error" role="alert">{error}</p>}
      {loading && !loaded ? <p className="notification-empty" role="status">Loading recent activity…</p>
        : items.length ? <ul className="notification-list" aria-label="Recent platform activity">
          {items.map(item => (
            <li key={item.id}>
              <span className="notification-event-dot" aria-hidden="true"/>
              <div>
                <strong>{item.event_type.replaceAll("_", " ")}</strong>
                <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time>
              </div>
            </li>
          ))}
        </ul>
        : !error && <p className="notification-empty">No recent activity has been recorded yet.</p>}
    </section>
  );
}

function AcademicProgressPage() {
  type Learner = {
    id: string;
    student_id: string | null;
    full_name: string;
    preferred_name: string;
    grade: string;
    curriculum: string;
    education_level: string;
    institution_type: string;
    qualification_level: string;
    course: string;
    academic_year: string;
    account_status: string;
  };
  type StudyRow = { learner_id: string; duration_minutes: number; started_at: string };
  type AttemptRow = { learner_id: string; score: number; total_points: number; submitted_at: string; marked_at: string | null };
  type HomeworkAttemptRow = { learner_id:string; homework_id:string; ai_score:number|null; teacher_score:number|null; total_points:number; submitted_at:string|null; completed_at:string|null; ai_marking_status:string; ai_marked_at:string|null; marked_at:string|null };
  type PracticeRow = { learner_id: string; score: number | null; max_score: number | null; created_at: string };
  type AssignmentRow = { learner_id: string; id: string };
  type SubjectRow = { learner_id: string; name: string };
  type LearnerProgress = {
    learner: Learner;
    subjects: Set<string>;
    studyMinutes: number;
    assignments: number;
    submissions: number;
    score: number;
    possible: number;
    lastActivity: string;
  };

  const [learners, setLearners] = useState<LearnerProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  type AssessmentDetail = { id:string; title:string; subject_name:string; score:number; total_points:number; submitted_at:string; marked_at:string|null; teacher_feedback:string; result_type?:string };
  type MemoryDetail = { strengths:unknown; difficulties:unknown; goals:unknown; recent_topics:unknown; updated_at:string } | null;
  type RecordEvent = { id:string; event_type:string; score:number|null; max_score:number|null; duration_minutes:number|null; created_at:string; metadata:unknown };
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [assessmentRecords, setAssessmentRecords] = useState<AssessmentDetail[]>([]);
  const [recordEvents, setRecordEvents] = useState<RecordEvent[]>([]);
  const [learningMemory, setLearningMemory] = useState<MemoryDetail>(null);
  const [recordLoading, setRecordLoading] = useState(false);
  const [recordError, setRecordError] = useState('');

  const refresh = async () => {
    if (!supabase) {
      setError('The Studyspace database is not configured.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    const [profileResult, studyResult, assignmentResult, attemptResult, homeworkAttemptResult, practiceResult, subjectResult] = await Promise.all([
      supabase.from('profiles').select('id,student_id,full_name,preferred_name,grade,curriculum,education_level,institution_type,qualification_level,course,academic_year,account_status').eq('role','learner').order('preferred_name'),
      supabase.from('study_sessions').select('learner_id,duration_minutes,started_at').order('started_at',{ascending:false}),
      supabase.from('exercise_assignments').select('id,learner_id'),
      supabase.from('exercise_attempts').select('learner_id,score,total_points,submitted_at,marked_at,teacher_review_required').eq('teacher_review_required',false).order('submitted_at',{ascending:false}),
      supabase.from('session_homework_submissions').select('learner_id,homework_id,ai_score,teacher_score,total_points,submitted_at,completed_at,ai_marking_status,ai_marked_at,marked_at').in('ai_marking_status',['ai_marked','teacher_marked']).order('submitted_at',{ascending:false}),
      supabase.from('progress_events').select('learner_id,score,max_score,created_at').eq('event_type','weekly_test_attempt').order('created_at',{ascending:false}),
      supabase.from('student_subjects').select('learner_id,name'),
    ]);
    const failed = [profileResult.error,studyResult.error,assignmentResult.error,attemptResult.error,homeworkAttemptResult.error,practiceResult.error,subjectResult.error].find(Boolean);
    if (failed) {
      setError('Academic progress could not be loaded. Check administrator permissions and the latest database migrations, then refresh.');
      setLearners([]);
      setLoading(false);
      return;
    }

    const progress = new Map<string,LearnerProgress>();
    for (const learner of (profileResult.data || []) as Learner[]) {
      const legacyLevel = String(learner.education_level || '');
      const educationLevel = normalizeEducationStage(legacyLevel, learner.grade, learner.course, learner.institution_type);
      const normalizedLearner = {
        ...learner,
        education_level: educationLevel,
        institution_type: normalizeInstitutionType(educationLevel, learner.institution_type, legacyLevel),
      };
      progress.set(learner.id,{
        learner: normalizedLearner,
        subjects:new Set<string>(),
        studyMinutes:0,
        assignments:0,
        submissions:0,
        score:0,
        possible:0,
        lastActivity:'',
      });
    }
    for (const row of (subjectResult.data || []) as SubjectRow[]) {
      const item=progress.get(row.learner_id);
      if(item && row.name) item.subjects.add(row.name);
    }
    for (const row of (studyResult.data || []) as StudyRow[]) {
      const item=progress.get(row.learner_id);
      if(!item) continue;
      item.studyMinutes+=Math.max(0,Number(row.duration_minutes)||0);
      if(row.started_at && row.started_at>item.lastActivity) item.lastActivity=row.started_at;
    }
    for (const row of (assignmentResult.data || []) as AssignmentRow[]) {
      const item=progress.get(row.learner_id);
      if(item) item.assignments+=1;
    }
    for (const row of (attemptResult.data || []) as AttemptRow[]) {
      const item=progress.get(row.learner_id);
      if(!item) continue;
      item.submissions+=1;
      item.score+=Math.max(0,Number(row.score)||0);
      item.possible+=Math.max(0,Number(row.total_points)||0);
      const activity=row.marked_at||row.submitted_at;
      if(activity && activity>item.lastActivity) item.lastActivity=activity;
    }
    for (const row of (homeworkAttemptResult.data || []) as HomeworkAttemptRow[]) {
      const item=progress.get(row.learner_id);
      const score=row.teacher_score ?? row.ai_score;
      if(!item || score===null || Number(row.total_points)<=0) continue;
      item.submissions+=1;
      item.score+=Math.max(0,Number(score)||0);
      item.possible+=Math.max(0,Number(row.total_points)||0);
      const activity=row.marked_at||row.ai_marked_at||row.submitted_at||row.completed_at||'';
      if(activity && activity>item.lastActivity)item.lastActivity=activity;
    }
    for (const row of (practiceResult.data || []) as PracticeRow[]) {
      const item=progress.get(row.learner_id);
      if(!item) continue;
      item.submissions+=1;
      item.score+=Math.max(0,Number(row.score)||0);
      item.possible+=Math.max(0,Number(row.max_score)||0);
      if(row.created_at && row.created_at>item.lastActivity) item.lastActivity=row.created_at;
    }
    setLearners([...progress.values()].sort((a,b)=>b.lastActivity.localeCompare(a.lastActivity)||a.learner.preferred_name.localeCompare(b.learner.preferred_name)));
    setUpdatedAt(new Date().toISOString());
    setLoading(false);
  };

  useEffect(()=>{
    void refresh();
    const onFocus=()=>{if(document.visibilityState==='visible')void refresh();};
    const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void refresh();},60000);
    window.addEventListener('focus',onFocus);
    return()=>{window.clearInterval(timer);window.removeEventListener('focus',onFocus);};
  },[]);

  const loadLearnerRecord = async (learnerId:string) => {
    if (!supabase || recordLoading) return;
    setSelectedRecordId(learnerId);
    setRecordLoading(true);
    setRecordError('');
    setAssessmentRecords([]);
    setRecordEvents([]);
    setLearningMemory(null);
    const issues:string[]=[];
    try {
      const [assignmentRows, attemptRows, homeworkSubmissionRows, eventRows, memoryRow] = await Promise.all([
        supabase.from('exercise_assignments').select('id,exercise_set_id').eq('learner_id',learnerId),
        supabase.from('exercise_attempts').select('id,assignment_id,score,total_points,submitted_at,marked_at,teacher_feedback,teacher_review_required').eq('learner_id',learnerId).eq('teacher_review_required',false).order('submitted_at',{ascending:false}).limit(100),
        supabase.from('session_homework_submissions').select('id,homework_id,ai_score,teacher_score,total_points,submitted_at,completed_at,ai_feedback,teacher_feedback,ai_marking_status,ai_marked_at,marked_at').eq('learner_id',learnerId).in('ai_marking_status',['ai_marked','teacher_marked']).order('submitted_at',{ascending:false}).limit(100),
        supabase.from('progress_events').select('id,event_type,score,max_score,duration_minutes,created_at,metadata').eq('learner_id',learnerId).order('created_at',{ascending:false}).limit(50),
        supabase.from('mia_learning_memory').select('strengths,difficulties,goals,recent_topics,updated_at').eq('learner_id',learnerId).maybeSingle(),
      ]);
      if(assignmentRows.error)issues.push('assessment assignment links');
      if(attemptRows.error)issues.push('assessment attempts');
      if(homeworkSubmissionRows.error)issues.push('live-class homework');
      if(eventRows.error)issues.push('progress events');
      if(memoryRow.error)issues.push('MIΛ learning observations');

      const assignmentMap=new Map(((assignmentRows.data??[]) as {id:string;exercise_set_id:string}[]).map(x=>[x.id,x.exercise_set_id]));
      const exerciseSetIds=[...new Set([...assignmentMap.values()])];
      const exerciseSets=exerciseSetIds.length
        ? await supabase.from('exercise_sets').select('id,title,subject_name').in('id',exerciseSetIds)
        : {data:[],error:null};
      if(exerciseSets.error)issues.push('assessment titles');
      const sets=new Map(((exerciseSets.data??[]) as {id:string;title:string;subject_name:string}[]).map(x=>[x.id,x]));
      const rows=((attemptRows.data??[]) as {id:string;assignment_id:string;score:number|null;total_points:number|null;submitted_at:string;marked_at:string|null;teacher_feedback:string|null}[])
        .map(x=>{
          const set=sets.get(assignmentMap.get(x.assignment_id)||'');
          return {id:x.id,title:set?.title||'Assessment',subject_name:set?.subject_name||'General',score:Number(x.score)||0,total_points:Number(x.total_points)||0,submitted_at:x.submitted_at,marked_at:x.marked_at,teacher_feedback:x.teacher_feedback||''};
        });

      const homeworkRows=(homeworkSubmissionRows.data??[]) as {id:string;homework_id:string;ai_score:number|null;teacher_score:number|null;total_points:number;submitted_at:string|null;completed_at:string|null;ai_feedback:string|null;teacher_feedback:string|null;ai_marking_status:string;ai_marked_at:string|null;marked_at:string|null}[];
      const homeworkIds=[...new Set(homeworkRows.map(x=>x.homework_id))];
      const homeworkDefinitions=homeworkIds.length
        ? await supabase.from('session_homework').select('id,title,session_id').in('id',homeworkIds)
        : {data:[],error:null};
      if(homeworkDefinitions.error)issues.push('live-class homework titles');
      const homeworkById=new Map(((homeworkDefinitions.data??[]) as {id:string;title:string;session_id:string|null}[]).map(x=>[x.id,x]));
      const sessionIds=[...new Set([...homeworkById.values()].map(x=>x.session_id).filter((x):x is string=>Boolean(x)))];
      const sessions=sessionIds.length
        ? await supabase.from('class_sessions').select('id,subject_name').in('id',sessionIds)
        : {data:[],error:null};
      if(sessions.error)issues.push('class subject names');
      const sessionSubjects=new Map(((sessions.data??[]) as {id:string;subject_name:string}[]).map(x=>[x.id,x.subject_name]));
      const classHomeworkRecords:AssessmentDetail[]=homeworkRows.flatMap(x=>{
        const mark=x.teacher_score??x.ai_score;
        if(mark===null||Number(x.total_points)<=0)return [];
        const definition=homeworkById.get(x.homework_id);
        return [{
          id:'class-homework:'+x.id,
          title:definition?.title||'Live-class homework',
          subject_name:sessionSubjects.get(definition?.session_id||'')||'General',
          score:Number(mark)||0,total_points:Number(x.total_points)||0,
          submitted_at:x.submitted_at||x.completed_at||'',
          marked_at:x.marked_at||x.ai_marked_at,
          teacher_feedback:x.teacher_feedback||x.ai_feedback||'',
          result_type:'Live-class homework',
        }];
      });

      setAssessmentRecords([...rows.map(x=>({...x,result_type:'Assigned assessment'})),...classHomeworkRecords].sort((a,b)=>b.submitted_at.localeCompare(a.submitted_at)));
      setRecordEvents((eventRows.data??[]) as RecordEvent[]);
      setLearningMemory((memoryRow.data??null) as MemoryDetail);
      setRecordError(issues.length
        ? 'Some supporting details could not be loaded ('+issues.join(', ')+'). Any available assessment records are still shown.'
        : '');
    } catch(reason) {
      setRecordError(reason instanceof Error?reason.message:'The learner record could not be loaded.');
    } finally { setRecordLoading(false); }
  };

  useEffect(()=>{
    if(!selectedRecordId)return;
    const timer=window.setTimeout(()=>{
      document.getElementById("monitor-progress-records")?.scrollIntoView({behavior:"smooth",block:"start"});
    },80);
    return()=>window.clearTimeout(timer);
  },[selectedRecordId]);

  useEffect(()=>{
    if(!selectedRecordId)return;
    const timer=window.setInterval(()=>void loadLearnerRecord(selectedRecordId),45000);
    return()=>window.clearInterval(timer);
  },[selectedRecordId]);

  const visible=learners.filter(item=>{
    const value=[item.learner.student_id,item.learner.full_name,item.learner.preferred_name,item.learner.education_level,item.learner.grade,item.learner.course,item.learner.curriculum].join(' ').toLocaleLowerCase();
    return value.includes(search.trim().toLocaleLowerCase());
  });
  const active=learners.filter(item=>item.learner.account_status==='active').length;
  const minutes=learners.reduce((sum,item)=>sum+item.studyMinutes,0);
  const attempts=learners.reduce((sum,item)=>sum+item.submissions,0);
  const scored=learners.reduce((sum,item)=>sum+item.possible,0);
  const earned=learners.reduce((sum,item)=>sum+item.score,0);
  const average=scored>0?Math.round(earned/scored*100):null;

  return <div className="subpage">
    <div className="welcome-row">
      <div><div className="eyebrow"><TrendingUp size={14}/> LEARNER OUTCOMES</div><h1>Academic <span>progress.</span></h1><p className="page-subtitle">Review study activity, assigned work and assessment performance across your learners.</p></div>
      <button className="primary-button" onClick={()=>void refresh()} disabled={loading}><RefreshCw size={16}/>{loading?'Refreshing…':'Refresh data'}</button>
    </div>
    <section className="stats-grid" aria-label="Academic progress summary">
      <StatCard label="LEARNERS" value={String(learners.length)} detail={active+' active accounts'} icon={<Users size={19}/>}/>
      <StatCard label="STUDY TIME" value={(minutes/60).toFixed(1)+'h'} detail="Recorded study sessions" icon={<Clock3 size={19}/>}/>
      <StatCard label="SUBMISSIONS" value={String(attempts)} detail="Assessments, class homework and practice tests" icon={<FileText size={19}/>}/>
      <StatCard label="AVERAGE SCORE" value={average===null?'—':average+'%'} detail={scored?'Across automatically scored work':'No scored work yet'} icon={<Activity size={19}/>}/>
    </section>
    <label className="learners-search"><span>Find a learner</span><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search by Student ID, name, grade or curriculum"/></label>
    {updatedAt&&<p className="subtle-note">Last refreshed {new Date(updatedAt).toLocaleString()} · Study time and submitted work are read from the shared Studyspace database.</p>}
    {error&&<p className="inline-message error-message" role="alert">{error}</p>}
    <section className="panel learners-list-panel">
      {loading?<div className="classroom-empty">Loading learner progress…</div>:visible.length?visible.map(item=>{
        const percent=item.possible>0?Math.round(item.score/item.possible*100):null;
        return <article className="learner-row" key={item.learner.id}>
          <div className="learner-avatar">{(item.learner.preferred_name||item.learner.full_name||'S').slice(0,1).toUpperCase()}</div>
          <div className="learner-identity"><strong>{item.learner.preferred_name||item.learner.full_name||'Learner'}</strong><span>{item.learner.student_id||'No Student ID'} · {item.learner.education_level||'Stage not set'} · {item.learner.grade||'Grade not set'} · {item.learner.curriculum||'Curriculum not set'}</span>{item.learner.education_level==='Tertiary'&&<small>{[item.learner.institution_type,item.learner.qualification_level,item.learner.course].filter(Boolean).join(' · ')}</small>}<small>{item.subjects.size} subjects · {item.assignments} assigned · {item.submissions} submitted</small></div>
          <span className="pin-status">{percent===null?'No score yet':percent+'% average'}</span>
          <div className="learner-actions"><span className="subtle-note">{Math.floor(item.studyMinutes/60)}h {item.studyMinutes%60}m study</span><small>{item.lastActivity?new Date(item.lastActivity).toLocaleDateString():'No activity yet'}</small><button type="button" className="subtle-button" aria-controls="monitor-progress-records" aria-expanded={selectedRecordId===item.learner.id} onClick={()=>void loadLearnerRecord(item.learner.id)} disabled={recordLoading}>{recordLoading&&selectedRecordId===item.learner.id?'Opening…':selectedRecordId===item.learner.id?'Records open':'View records'}</button></div>
        </article>;
      }):<div className="classroom-empty"><Activity size={25}/><strong>{search?'No matching learners':'No learner activity yet'}</strong><span>{search?'Try another search term.':'Learner study sessions and completed assessments will appear here as they use Studyspace.'}</span></div>}
    </section>
    <p className="subtle-note">Scores include formal assessments, live-class homework and self-practice tests. Written responses awaiting teacher review are kept provisional until a teacher publishes the final mark.</p>
    {selectedRecordId && <section id="monitor-progress-records" className="panel monitor-progress-records" aria-live="polite" aria-label="Selected learner academic records">
      {(() => {
        const selected=learners.find(x=>x.learner.id===selectedRecordId)?.learner;
        const points=assessmentRecords.slice().reverse().map((x,i)=>{
          const value=x.total_points>0?Math.max(0,Math.min(100,x.score/x.total_points*100)):0;
          return {value,x:24+(assessmentRecords.length===1?236:i*472/(assessmentRecords.length-1)),y:178-value*1.48};
        });
        const line=points.map(p=>p.x+","+p.y).join(" ");
        const arrayText=(value:unknown):string[]=>Array.isArray(value)?value.map(x=>typeof x==="string"?x:JSON.stringify(x)).filter(Boolean).slice(0,8):[];
        return <>
          <div className="panel-heading"><div><h2>Student academic record</h2><p>{selected?.preferred_name||selected?.full_name||'Selected learner'} · {selected?.student_id||'No Student ID'} · {selected?.education_level||'Stage not set'} · {selected?.grade||'Grade not set'}</p></div><div><button type="button" className="subtle-button" onClick={()=>void loadLearnerRecord(selectedRecordId)} disabled={recordLoading}><RefreshCw size={14}/> Refresh</button><button type="button" className="icon-button" aria-label="Close student record" onClick={()=>setSelectedRecordId(null)}><X size={15}/></button></div></div>
          <div className="monitor-record-education"><strong>Academic pathway</strong><span>{selected?.education_level||'Stage not set'}{selected?.grade?' · '+selected.grade:''}{selected?.academic_year?' · '+selected.academic_year:''}</span><small>{selected?.education_level==='Tertiary'?[selected?.institution_type,selected?.qualification_level,selected?.course].filter(Boolean).join(' · '):selected?.curriculum||'Curriculum not set'}</small></div>
          {recordError&&<p className="inline-message" role="status">{recordError}</p>}
          {recordLoading?<div className="classroom-empty">Loading this learner’s records…</div>:<>
            <div className="monitor-record-stat-row">
              <article><span>ASSESSMENTS MARKED</span><strong>{assessmentRecords.length}</strong></article>
              <article><span>AVERAGE RESULT</span><strong>{assessmentRecords.length?Math.round(assessmentRecords.reduce((n,x)=>n+(x.total_points?x.score/x.total_points*100:0),0)/assessmentRecords.length)+'%':'—'}</strong></article>
              <article><span>PROGRESS EVENTS</span><strong>{recordEvents.length}</strong></article>
            </div>
            <div className="monitor-record-chart">
              <div><strong>Assessment history</strong><span>Score percentage by submitted assessment</span></div>
              {assessmentRecords.length?<svg viewBox="0 0 520 205" role="img" aria-label="Learner assessment scores from zero to one hundred percent">
                {[0,25,50,75,100].map(v=><g key={v}><line x1="24" x2="496" y1={178-v*1.48} y2={178-v*1.48}/><text x="2" y={182-v*1.48}>{v}</text></g>)}
                <polyline points={line} fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
                {points.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="4"><title>{Math.round(p.value)}%</title></circle>)}
              </svg>:<p>No assessment scores are recorded yet.</p>}
            </div>
            <div className="monitor-record-assessments">
              <strong>Past tests and marked work</strong>
              {assessmentRecords.length?assessmentRecords.map(x=><article key={x.id}><div><strong>{x.title}</strong><span>{x.result_type||'Assessment'} · {x.subject_name} · {x.submitted_at?new Date(x.submitted_at).toLocaleDateString():'Date not recorded'}</span>{x.teacher_feedback&&<small>Feedback: {x.teacher_feedback}</small>}</div><b>{x.total_points?Math.round(x.score/x.total_points*100)+'%':'Awaiting score'}</b></article>):<p>No past test records yet.</p>}
            </div>
            <div className="monitor-record-mia">
              <strong><Brain size={15}/> MIΛ learning observations</strong>
              <div className="monitor-record-mia-grid">
                <article><b>Strengths</b>{arrayText(learningMemory?.strengths).length?<ul>{arrayText(learningMemory?.strengths).map((x,i)=><li key={i}>{x}</li>)}</ul>:<p>No strengths have been recorded yet.</p>}</article>
                <article><b>Areas to focus on</b>{arrayText(learningMemory?.difficulties).length?<ul>{arrayText(learningMemory?.difficulties).map((x,i)=><li key={i}>{x}</li>)}</ul>:<p>No focus areas have been recorded yet.</p>}</article>
              </div>
              {arrayText(learningMemory?.goals).length>0&&<p><b>Goals:</b> {arrayText(learningMemory?.goals).join(' · ')}</p>}
              {arrayText(learningMemory?.recent_topics).length>0&&<p><b>Recent topics:</b> {arrayText(learningMemory?.recent_topics).join(' · ')}</p>}
              <small>{learningMemory?.updated_at?'MIΛ notes last updated '+new Date(learningMemory.updated_at).toLocaleString():'MIΛ has not saved a learning summary for this learner yet.'}</small>
            </div>
            <div className="monitor-record-events"><strong>Other learning records</strong>{recordEvents.length?recordEvents.slice(0,12).map(x=><article key={x.id}><span>{x.event_type.replaceAll('_',' ')}</span><time>{new Date(x.created_at).toLocaleString()}</time>{x.score!==null&&x.max_score? <b>{x.score}/{x.max_score}</b>:null}</article>):<p>No other learning records recorded yet.</p>}</div>
          </>}
        </>;
      })()}
    </section>}
  </div>;
}

function Overview({ navigate, supabaseConfigured }: { navigate: (page: Page) => void; supabaseConfigured: boolean }) {
  const [stats, setStats] = useState<{ learners: number; activeLearners: number; activePins: number; sessions: number } | null>(null);
  const [activity, setActivity] = useState<{ id: number; event_type: string; created_at: string }[]>([]);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState("");

  const refreshOverview = async () => {
    if (!supabase) { setStatsLoading(false); setStatsError("Supabase is not configured."); return; }
    setStatsLoading(true);
    setStatsError("");
    const now = new Date().toISOString();
    const [learners, activeLearners, pins, sessions, events] = await Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "learner"),
      supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "learner").eq("account_status", "active"),
      supabase.from("enrolment_pins").select("id", { count: "exact", head: true }).is("redeemed_at", null).is("revoked_at", null).gt("expires_at", now),
      supabase.from("study_sessions").select("id", { count: "exact", head: true }),
      supabase.from("audit_events").select("id,event_type,created_at").order("created_at", { ascending: false }).limit(5),
    ]);
    const failed = [learners.error, activeLearners.error, pins.error, sessions.error, events.error].find(Boolean);
    if (failed) {
      setStatsError("Some dashboard data could not be loaded. Confirm the latest Studyspace database migrations and administrator permissions, then refresh.");
      setStats(null);
      setActivity([]);
    } else {
      setStats({
        learners: learners.count ?? 0,
        activeLearners: activeLearners.count ?? 0,
        activePins: pins.count ?? 0,
        sessions: sessions.count ?? 0,
      });
      setActivity((events.data ?? []) as { id: number; event_type: string; created_at: string }[]);
    }
    setStatsLoading(false);
  };

  useEffect(() => { void refreshOverview(); }, []);

  return (
    <>
      <div className="welcome-row">
        <div>
          <div className="eyebrow"><LayoutDashboard size={14} /> STUDY SPACE MONITOR · OVERVIEW</div>
          <h1>Operations <span>at a glance.</span></h1>
          <p className="page-subtitle">A unified control workspace for learner operations, academic delivery, content governance and institutional activity.</p>
        </div>
        <button className="primary-button" onClick={() => navigate('Access PINs')}><Plus size={17} /> Generate PIN</button>
      </div>

      <div className="setup-banner">
        <div className="setup-banner-icon"><ShieldCheck size={21} /></div>
        <div className="setup-banner-copy">
          <strong>{supabaseConfigured ? 'Shared Study Space data connection configured' : 'Connect the shared Study Space workspace'}</strong>
          <p>{supabaseConfigured ? 'Live learner, enrolment, session and audit data are read from the existing shared Study Space backend.' : 'The workspace remains locked until its Supabase project URL and publishable key are configured.'}</p>
        </div>
        <button className="text-button" onClick={() => navigate('Settings')}>Connection settings <ArrowUpRight size={15} /></button>
      </div>

      <section className="stats-grid" aria-label="Workspace summary">
        <StatCard label="Total learners" value={statsLoading ? "…" : stats ? String(stats.learners) : "—"} detail={stats ? stats.activeLearners + " active" : "Live database count"} icon={<Users size={19} />} />
        <StatCard label="Active PINs" value={statsLoading ? "…" : stats ? String(stats.activePins) : "—"} detail="Unused and not expired" icon={<KeyRound size={19} />} />
        <StatCard label="Active learners" value={statsLoading ? "…" : stats ? String(stats.activeLearners) : "—"} detail="Accounts allowed to sign in" icon={<CheckCircle2 size={19} />} />
        <StatCard label="Study sessions" value={statsLoading ? "…" : stats ? String(stats.sessions) : "—"} detail="Recorded learner sessions" icon={<Activity size={19} />} />
      </section>
      <div className="dashboard-refresh-row">
        {statsError && <p className="inline-message error-message" role="alert">{statsError}</p>}
        <button className="subtle-button" onClick={() => void refreshOverview()} disabled={statsLoading}>{statsLoading ? "Refreshing…" : "Refresh live counts"}</button>
      </div>

      <section className="command-workspaces" aria-label="Study Space Monitor workspaces">
        <div className="command-workspaces-heading">
          <div><span>WORKSPACES</span><h2>Move work forward</h2><p>Open a connected workspace. Access is governed by your signed-in administrator session.</p></div>
        </div>
        <div className="command-workspaces-grid">
          <button type="button" className="command-workspace-card ss-motion-tilt" onClick={() => navigate('Learners')}><span className="command-workspace-icon violet"><Users size={19}/></span><span><strong>Learner operations</strong><small>Accounts, enrolment, guardians and access</small></span><ArrowUpRight size={16}/></button>
          <button type="button" className="command-workspace-card ss-motion-tilt" onClick={() => navigate("Today's Session")}><span className="command-workspace-icon blue"><CalendarDays size={19}/></span><span><strong>Academic delivery</strong><small>Today's classes, timetable and teaching</small></span><ArrowUpRight size={16}/></button>
          <button type="button" className="command-workspace-card ss-motion-tilt" onClick={() => navigate('Learning materials')}><span className="command-workspace-icon green"><BookOpen size={19}/></span><span><strong>Content governance</strong><small>Review and approve learning materials</small></span><ArrowUpRight size={16}/></button>
          <button type="button" className="command-workspace-card ss-motion-tilt" onClick={() => navigate('Content Studio')}><span className="command-workspace-icon amber"><PenTool size={19}/></span><span><strong>Assessment studio</strong><small>Create and manage academic assessments</small></span><ArrowUpRight size={16}/></button>
          <button type="button" className="command-workspace-card ss-motion-tilt" onClick={() => navigate('Academic progress')}><span className="command-workspace-icon teal"><Activity size={19}/></span><span><strong>Learning intelligence</strong><small>Progress, engagement and student activity</small></span><ArrowUpRight size={16}/></button>
          <button type="button" className="command-workspace-card ss-motion-tilt" onClick={() => navigate('Subscriptions')}><span className="command-workspace-icon rose"><CreditCard size={19}/></span><span><strong>Business administration</strong><small>Subscriptions and account services</small></span><ArrowUpRight size={16}/></button>
        </div>
      </section>

      <div className="dashboard-grid">
        <section className="panel activity-panel">
          <div className="panel-heading">
            <div><h2>Recent activity</h2><p>Latest account and workspace events</p></div>
            <button className="subtle-button" onClick={() => void refreshOverview()} disabled={statsLoading}>Refresh <ArrowUpRight size={14} /></button>
          </div>
          {activity.length ? <div className="dashboard-activity-list">{activity.map(event => <article className="dashboard-activity-row" key={event.id}>
            <span className="activity-event-dot" />
            <div><strong>{event.event_type.replaceAll("_", " ")}</strong><small>{new Date(event.created_at).toLocaleString()}</small></div>
          </article>)}</div> : <div className="empty-activity">
            <div className="empty-illustration">
              <div className="orbit orbit-one" /><div className="orbit orbit-two" />
              <div className="illustration-core"><Activity size={27} /></div>
              <span className="float-dot dot-one" /><span className="float-dot dot-two" />
            </div>
            <strong>{statsLoading ? "Loading recent activity…" : statsError ? "Activity is unavailable" : "Your activity feed is waiting"}</strong>
            <p>When administrators create invitations and learners join or study, their recorded events will appear here.</p>
          </div>}
        </section>

        <section className="panel quick-panel">
          <div className="panel-heading"><div><h2>Quick actions</h2><p>Manage your workspace</p></div><SlidersHorizontal size={17} className="muted-icon" /></div>
          <button className="quick-action" onClick={() => navigate('Access PINs')}>
            <span className="quick-icon purple"><KeyRound size={18} /></span>
            <span><strong>Access PINs</strong><small>Renew an expired learner account</small></span>
            <ArrowUpRight size={16} />
          </button>
          <button className="quick-action" onClick={() => navigate('Learners')}>
            <span className="quick-icon blue"><Users size={18} /></span>
            <span><strong>Manage learners</strong><small>View learner accounts</small></span>
            <ArrowUpRight size={16} />
          </button>
          <button className="quick-action" onClick={() => navigate('Content Studio')}>
            <span className="quick-icon green"><BookOpen size={18} /></span>
            <span><strong>Content Studio</strong><small>Prepare learning materials</small></span>
            <ArrowUpRight size={16} />
          </button>
          <div className="quick-note"><LockKeyhole size={14} /> Administrator access and privileged actions require verified MFA.</div>
        </section>
      </div>

      <footer className="page-footer"><span>STUDYSPACE MONITOR <b>·</b> FOUNDATION 0.3</span><span>Live workspace data.</span></footer>
    </>
  )
}

function StatCard({ label, value, detail, icon }: { label: string; value: string; detail: string; icon: React.ReactNode }) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><span className="stat-icon">{icon}</span></div><div className="stat-value ss-motion-number">{value}</div><div className="stat-detail">{detail}</div></div>
}

function PinPage() {
  type LegacyPinRecord = { id: string; student_id: string | null; expires_at: string; redeemed_at: string | null; revoked_at: string | null; created_at: string };
  type ExpiredLearner = {
    id: string;
    student_id: string;
    full_name: string | null;
    preferred_name: string | null;
    subscription_tier: string | null;
    subscription_expires_at: string | null;
    trial_expires_at: string | null;
  };
  type PlanTier = "weekly" | "two_weeks" | "monthly";
  const [legacyPins, setLegacyPins] = useState<LegacyPinRecord[]>([]);
  const [expiredLearners, setExpiredLearners] = useState<ExpiredLearner[]>([]);
  const [selectedLearnerId, setSelectedLearnerId] = useState("");
  const [selectedPlan, setSelectedPlan] = useState<PlanTier>("monthly");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [newPin, setNewPin] = useState<{ pin: string; studentId: string; planTier: PlanTier; expiresAt: string } | null>(null);

  const refresh = async () => {
    if (!supabase) return;
    const [legacyResult, learnersResult] = await Promise.all([
      supabase.from("enrolment_pins")
        .select("id,student_id,expires_at,redeemed_at,revoked_at,created_at")
        .order("created_at", { ascending: false }).limit(30),
      supabase.from("profiles")
        .select("id,student_id,full_name,preferred_name,subscription_tier,subscription_expires_at,trial_expires_at")
        .eq("role", "learner").eq("account_status", "active")
        .order("full_name", { ascending: true })
    ]);

    if (legacyResult.error) setError("Could not load legacy invitation history.");
    else setLegacyPins((legacyResult.data ?? []) as LegacyPinRecord[]);

    if (learnersResult.error) {
      setError("Could not load active learner records. Check administrator database permissions.");
      return;
    }
    const eligible = ((learnersResult.data ?? []) as ExpiredLearner[]).filter(learner => {
      if (!/^STU-[A-Z0-9]{8}$/.test(String(learner.student_id ?? ""))) return false;
      const expiry = learner.subscription_tier
        ? learner.subscription_expires_at
        : learner.trial_expires_at;
      return !expiry || new Date(expiry).getTime() <= Date.now();
    });
    setExpiredLearners(eligible);
    setSelectedLearnerId(current => eligible.some(learner => learner.id === current) ? current : (eligible[0]?.id ?? ""));
  };

  useEffect(() => { void refresh(); }, []);

  const selectedLearner = expiredLearners.find(learner => learner.id === selectedLearnerId);
  const planNames: Record<PlanTier, string> = {
    weekly: "Weekly · 7 days",
    two_weeks: "2 weeks · 14 days",
    monthly: "Monthly · 28 days",
  };

  const createPin = async () => {
    if (!supabase) { setError("Connect Supabase before issuing an access PIN."); return; }
    if (!selectedLearner?.student_id) { setError("Select a learner whose trial or current plan has expired."); return; }
    setBusy(true); setError(""); setNotice(""); setNewPin(null);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("create-access-pin", {
        body: { studentId: selectedLearner.student_id, planTier: selectedPlan }
      });
      if (invokeError) throw invokeError;
      if (data?.success !== true || !data?.pin || !data?.studentId || !data?.expiresAt) {
        throw new Error(data?.error || "The server did not return a new access PIN.");
      }
      setNewPin({
        pin: String(data.pin),
        studentId: String(data.studentId),
        planTier: selectedPlan,
        expiresAt: String(data.expiresAt),
      });
      setNotice("Renewal PIN issued. Copy it once and deliver it privately to the learner.");
      await refresh();
    } catch (reason) {
      setError(await describeFunctionError(reason, "Access PIN creation failed."));
    } finally {
      setBusy(false);
    }
  };

  const revokeLegacyPin = async (id: string) => {
    if (!supabase || !window.confirm("Revoke this unused legacy enrolment PIN? It cannot be redeemed afterwards.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("manage-enrolment-pin", { body: { pinId: id } });
      if (invokeError) throw invokeError;
      if (!data?.success) throw new Error(data?.error || "The legacy PIN could not be revoked.");
      setNotice(data.message || "Legacy PIN revoked.");
      await refresh();
    } catch (reason) {
      setError(await describeFunctionError(reason, "Legacy PIN revocation failed."));
    } finally {
      setBusy(false);
    }
  };

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setNotice("Copied. Deliver this information privately.");
    } catch {
      setNotice("Clipboard access is unavailable. Select and copy the value manually.");
    }
  };

  return <div className="subpage">
    <div className="eyebrow">ACCESS MANAGEMENT</div>
    <h1>Student Access PINs</h1>
    <p className="page-subtitle">New learners register directly in StudySpace Student. Issue a one-time PIN only for an existing learner after their 48-hour free trial or current paid plan has expired.</p>

    <div className="panel pin-create-panel">
      <div className="panel-heading"><div><h2>Issue a renewal PIN</h2><p>Requires an active administrator session with MFA verified. The PIN is tied to one Student ID.</p></div><KeyRound size={20}/></div>
      {expiredLearners.length ? <>
        <div className="pin-create-controls access-pin-admin-controls">
          <label>Expired learner
            <select value={selectedLearnerId} onChange={event => { setSelectedLearnerId(event.target.value); setNewPin(null); }}>
              {expiredLearners.map(learner => <option key={learner.id} value={learner.id}>{learner.student_id} · {learner.preferred_name || learner.full_name || "Learner"}</option>)}
            </select>
          </label>
          <label>Access plan
            <select value={selectedPlan} onChange={event => { setSelectedPlan(event.target.value as PlanTier); setNewPin(null); }}>
              <option value="weekly">Weekly · 7 days</option>
              <option value="two_weeks">2 weeks · 14 days</option>
              <option value="monthly">Monthly · 28 days</option>
            </select>
          </label>
          <button type="button" className="primary-button" onClick={() => void createPin()} disabled={busy || !selectedLearner}>
            {busy ? "Working…" : "Generate renewal PIN"}
          </button>
        </div>
        <p className="subtle-note">Issue this PIN only after the learner’s payment has been verified. The PIN expires 24 hours after it is created; the selected access period starts when the learner redeems it.</p>
      </> : <div className="classroom-empty"><LockKeyhole size={24}/><strong>No expired learner accounts</strong><span>New learners can register without a PIN. Renewal PINs become available here after a learner’s free trial or paid plan ends.</span></div>}

      {newPin && <div className="pin-issued-card">
        <strong>Renewal PIN · shown once</strong>
        <div><span>Student ID</span><code>{newPin.studentId}</code><button type="button" className="subtle-button" onClick={() => void copy(newPin.studentId)}>Copy ID</button></div>
        <div><span>Access PIN</span><code>{newPin.pin}</code><button type="button" className="subtle-button" onClick={() => void copy(newPin.pin)}>Copy PIN</button></div>
        <small>{planNames[newPin.planTier]} · Expires {new Date(newPin.expiresAt).toLocaleString()}. The learner redeems it from the Subscription page using the same Student ID account.</small>
      </div>}
      {notice && <p className="inline-message" role="status">{notice}</p>}
      {error && <p className="inline-message error-message" role="alert">{error}</p>}
      <div className="setting-row"><div><strong>Refresh learner eligibility</strong><span>The list includes active learner accounts whose current trial or plan has ended.</span></div><button type="button" className="secondary-button" disabled={busy} onClick={() => void refresh()}><RefreshCw size={15}/> Refresh</button></div>
    </div>

    <div className="panel pin-history-panel">
      <div className="panel-heading"><div><h2>Legacy enrolment invitation history</h2><p>{legacyPins.length} older record(s) · retained for audit and revocation</p></div><button type="button" className="subtle-button" onClick={() => void refresh()}>Refresh</button></div>
      {legacyPins.length ? <div className="pin-history-list">{legacyPins.map(pin => {
        const status = pin.redeemed_at ? "Redeemed" : pin.revoked_at ? "Revoked" : new Date(pin.expires_at).getTime() < Date.now() ? "Expired" : "Unused";
        return <article key={pin.id}><div><strong>{pin.student_id || "Student ID unavailable"}</strong><small>Created {new Date(pin.created_at).toLocaleDateString()} · Expires {new Date(pin.expires_at).toLocaleDateString()}</small></div><span className={"pin-status " + status.toLowerCase()}>{status}</span>{status === "Unused" && <button type="button" className="text-button" disabled={busy} onClick={() => void revokeLegacyPin(pin.id)}>Revoke</button>}</article>;
      })}</div> : <div className="classroom-empty"><KeyRound size={24}/><strong>No legacy invitations</strong><span>New learner registration is now self-service and does not use pre-issued Student IDs or PINs.</span></div>}
    </div>
  </div>;
}

function SettingsPage({ supabaseConfigured, onOpenTimetable }: {
  supabaseConfigured: boolean;
  onOpenTimetable: () => void;
}) {
  const [checking, setChecking] = useState(false);
  const [checks, setChecks] = useState<{ label: string; ok: boolean; detail: string }[]>([]);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [sessionBusy, setSessionBusy] = useState(false);
  const [sessionNotice, setSessionNotice] = useState('');
  const [sessionError, setSessionError] = useState('');
  const [googleLinked, setGoogleLinked] = useState(false);
  const [googleLinkBusy, setGoogleLinkBusy] = useState(false);
  const [googleLinkError, setGoogleLinkError] = useState('');
  const [googleLinkNotice, setGoogleLinkNotice] = useState('');
  const googleOAuthEnabled = import.meta.env.VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED === 'true';
  const [driveConnection, setDriveConnection] = useState<{ account_email?: string | null; connection_status?: string; granted_scopes?: string[]; connected_at?: string | null; last_health_check_at?: string | null; last_error_code?: string | null } | null>(null);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveError, setDriveError] = useState('');
  const [driveNotice, setDriveNotice] = useState('');
  const [driveFolders, setDriveFolders] = useState<{ folder_key: string; name: string; drive_folder_id: string }[]>([]);
  const [driveFiles, setDriveFiles] = useState<{ id: string; folder_key: string; file_name: string; mime_type: string; file_size: number; sha256_hex: string; uploaded_at: string }[]>([]);
  const [driveUploadFolder, setDriveUploadFolder] = useState('reading_library');
  const [driveSelectedFile, setDriveSelectedFile] = useState<File | null>(null);
  const [driveFileBusy, setDriveFileBusy] = useState(false);

  async function refreshDriveConnection() {
    if (!supabase) return;
    setDriveBusy(true); setDriveError('');
    try {
      const { data, error } = await supabase.functions.invoke('google-drive-vault', { body: { action: 'status' } });
      if (error) throw error;
      setDriveConnection(data?.connection ?? null);
    } catch (reason) {
      setDriveError(reason instanceof Error ? reason.message : 'Google Drive connection status could not be loaded.');
    } finally {
      setDriveBusy(false);
    }
  }

  async function checkStudySpaceDrive() {
    if (!supabase || driveBusy) return;
    setDriveBusy(true); setDriveError(''); setDriveNotice('');
    try {
      const { data, error } = await supabase.functions.invoke('google-drive-vault', { body: { action: 'check' } });
      if (error) throw error;
      setDriveConnection(data?.connection ?? null);
      if (data?.check?.ok === true) {
        setDriveNotice(data.check.message || 'Google Drive access verified.');
      } else {
        setDriveError(data?.check?.message || 'Google Drive access could not be verified.');
      }
    } catch (reason) {
      setDriveError(reason instanceof Error ? reason.message : 'The live Google Drive check failed.');
    } finally {
      setDriveBusy(false);
    }
  }

  async function refreshDriveFolders() {
    if (!supabase) return;
    try {
      const { data, error } = await supabase.functions.invoke('google-drive-vault', { body: { action: 'folders' } });
      if (error) throw error;
      setDriveFolders(Array.isArray(data?.folders) ? data.folders : []);
    } catch {
      setDriveFolders([]);
    }
  }

  async function provisionStudySpaceDriveFolders() {
    if (!supabase || driveBusy) return;
    const confirmed = window.confirm('Create or verify the six approved Study Space folders in the connected Google Drive account? This will create folders only. It will not upload, move, share or delete files.');
    if (!confirmed) return;
    setDriveBusy(true); setDriveError(''); setDriveNotice('');
    try {
      const { data, error } = await supabase.functions.invoke('google-drive-vault', { body: { action: 'provision_folders' } });
      if (error) throw error;
      if (data?.success !== true) throw new Error(data?.error || 'Study Space Drive folders could not be provisioned.');
      setDriveFolders(Array.isArray(data?.folders) ? data.folders : []);
      setDriveNotice(data.message || 'The six Study Space folders are ready.');
    } catch (reason) {
      setDriveError(reason instanceof Error ? reason.message : 'Study Space Drive folder setup failed.');
    } finally {
      setDriveBusy(false);
    }
  }


  async function refreshRegisteredDriveFiles() {
    if (!supabase) return;
    try { const { data, error } = await supabase.functions.invoke('google-drive-vault', { body: { action: 'files' } }); if (error) throw error; setDriveFiles(Array.isArray(data?.files) ? data.files : []); }
    catch { setDriveFiles([]); }
  }
  async function uploadDriveFile() {
    if (!supabase || !driveSelectedFile || driveFileBusy || driveConnection?.connection_status !== 'connected') return;
    const file=driveSelectedFile;
    const extension=file.name.split('.').pop()?.toLowerCase() ?? '';
    const fallbackTypes:Record<string,string>={pdf:'application/pdf',txt:'text/plain',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
    const mimeType=file.type||fallbackTypes[extension]||'application/octet-stream';
    if(file.size<1 || file.size>25*1024*1024){setDriveError('Choose a file between 1 byte and 25 MB.');return;}
    if(!window.confirm('Upload "'+file.name+'" to the selected Study Space Drive folder? The file will be checked before it becomes downloadable.')) return;
    setDriveFileBusy(true);setDriveError('');setDriveNotice('');
    try {
      const {data:finalized,error:uploadError}=await supabase.functions.invoke('google-drive-vault',{
        body:file,
        headers:{
          'Content-Type':mimeType,
          'x-studyspace-action':'upload_content',
          'x-studyspace-folder-key':driveUploadFolder,
          'x-studyspace-file-name':encodeURIComponent(file.name),
          'x-studyspace-file-type':mimeType,
        },
      });
      if(uploadError)throw uploadError;
      if(finalized?.success!==true)throw new Error(finalized?.error||'The uploaded file could not pass verification.');
      setDriveSelectedFile(null);const picker=document.getElementById('studyspace-drive-file-picker') as HTMLInputElement|null;if(picker)picker.value='';
      setDriveNotice('File uploaded and SHA-256 verified. It is now registered for authenticated downloads.');await refreshRegisteredDriveFiles();
    }catch(reason){setDriveError(reason instanceof Error?reason.message:'The file upload did not complete.');}
    finally{setDriveFileBusy(false);}
  }
  async function downloadDriveFile(file:{id:string;file_name:string}) {
    if(!supabase||driveFileBusy)return;
    setDriveFileBusy(true);setDriveError('');setDriveNotice('');
    try{
      const fileId=typeof file.id==='string'?file.id.trim():'';
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(fileId)){
        throw new Error('This file entry is incomplete. Refresh the verified file register and try again.');
      }
      const {data:authData,error:authError}=await supabase.auth.getSession();
      if(authError)throw authError;
      const accessToken=authData.session?.access_token;
      if(!accessToken)throw new Error('Your authenticated session has expired. Sign in again.');
      const supabaseUrl=import.meta.env.VITE_SUPABASE_URL;
      const publishableKey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||import.meta.env.VITE_SUPABASE_ANON_KEY;
      if(!supabaseUrl||!publishableKey)throw new Error('Study Space storage configuration is incomplete. Contact the Monitor administrator.');
      const downloadResponse=await fetch(supabaseUrl+'/functions/v1/google-drive-vault',{
        method:'POST',
        headers:{
          Authorization:'Bearer '+accessToken,
          apikey:publishableKey,
          'Content-Type':'application/json',
        },
        body:JSON.stringify({action:'download',file_id:fileId}),
      });
      if(!downloadResponse.ok){
        let detail='The verified file download was rejected (HTTP '+downloadResponse.status+').';
        try{const payload=await downloadResponse.clone().json();if(typeof payload.error==='string')detail=payload.error;}catch{}
        throw new Error(detail);
      }
      const responseType=(downloadResponse.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
      if(responseType==='application/json'||responseType==='text/plain'){
        const detail=(await downloadResponse.text()).slice(0,240);
        throw new Error(detail||'The server did not return a downloadable file.');
      }
      const data=await downloadResponse.blob();
      if(data.size===0)throw new Error('The verified file response was empty. No download was started.');
      const objectUrl=URL.createObjectURL(data),anchor=document.createElement('a');
      anchor.href=objectUrl;anchor.download=file.file_name;anchor.style.display='none';
      document.body.appendChild(anchor);anchor.click();anchor.remove();
      window.setTimeout(()=>URL.revokeObjectURL(objectUrl),60000);
      setDriveNotice('Verified file download was prepared. Check your browser downloads.');
    }catch(reason){setDriveError(reason instanceof Error?reason.message:'The file could not be downloaded.');}
    finally{setDriveFileBusy(false);await refreshRegisteredDriveFiles();}
  }

  async function connectStudySpaceDrive() {
    if (!supabase || driveBusy) return;
    setDriveBusy(true); setDriveError(''); setDriveNotice('');
    try {
      const { data, error } = await supabase.functions.invoke('google-drive-vault', { body: { action: 'connect' } });
      if (error) throw error;
      if (typeof data?.authorizationUrl !== 'string') throw new Error(data?.error || 'The Google authorization link was not returned.');
      window.location.assign(data.authorizationUrl);
    } catch (reason) {
      setDriveError(reason instanceof Error ? reason.message : 'Google Drive could not be connected.');
      setDriveBusy(false);
    }
  }

  useEffect(() => {
    void refreshDriveConnection();
    void refreshDriveFolders();
    void refreshRegisteredDriveFiles();
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    const refreshGoogleIdentity = async () => {
      const { data, error } = await client.auth.getUser();
      if (active && !error) setGoogleLinked(Boolean(data.user?.identities?.some(identity => identity.provider === 'google')));
    };
    void refreshGoogleIdentity();
    const { data: { subscription } } = client.auth.onAuthStateChange(() => { void refreshGoogleIdentity(); });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  async function connectAdminGoogle() {
    if (!supabase || googleLinkBusy || googleLinked) return;
    setGoogleLinkBusy(true); setGoogleLinkError(''); setGoogleLinkNotice('');
    try {
      const { data: current, error: currentError } = await supabase.auth.getUser();
      if (currentError || !current.user) throw new Error('Your administrator session could not be verified. Sign in again.');
      const { data, error } = await supabase.auth.linkIdentity({
        provider: 'google',
        options: { redirectTo: window.location.origin + window.location.pathname, queryParams: { prompt: 'select_account' } },
      });
      if (error) throw error;
      if (data?.url) window.location.assign(data.url);
    } catch (reason) {
      setGoogleLinkError(reason instanceof Error ? reason.message : 'Google could not be linked to this administrator account.');
      setGoogleLinkBusy(false);
    }
  }

  async function changeAdminPassword() {
    if (!supabase || passwordBusy) return;
    setPasswordError('');
    setPasswordNotice('');
    if (newPassword.length < 12) { setPasswordError('Use at least 12 characters for your new password.'); return; }
    if (newPassword !== confirmPassword) { setPasswordError('The password confirmation does not match.'); return; }
    setPasswordBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setConfirmPassword('');
      setPasswordNotice('Your administrator password has been updated.');
    } catch (reason) {
      setPasswordError(reason instanceof Error ? reason.message : 'Your password could not be updated. Try again.');
    } finally {
      setPasswordBusy(false);
    }
  }

  async function signOutOtherAdminSessions() {
    if (!supabase || sessionBusy) return;
    setSessionBusy(true);
    setSessionError('');
    setSessionNotice('');
    try {
      const { error } = await supabase.auth.signOut({ scope: 'others' });
      if (error) throw error;
      setSessionNotice('Other signed-in Monitor sessions have been revoked. This device remains signed in and MFA stays required.');
    } catch (reason) {
      setSessionError(reason instanceof Error ? reason.message : 'Other sessions could not be revoked. Try again.');
    } finally {
      setSessionBusy(false);
    }
  }

  async function runWorkspaceChecks() {
    if (!supabase) return;
    setChecking(true);
    const results = await Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "learner"),
      supabase.from("student_timetable_entries").select("id", { count: "exact", head: true }),
      supabase.from("exercise_assignments").select("id", { count: "exact", head: true }),
      supabase.from("student_goals").select("learner_id", { count: "exact", head: true }),
    ]);
    const labels = ["Learner records", "Timetable records", "Homework assignments", "Student study plans"];
    setChecks(results.map((result, index) => ({
      label: labels[index],
      ok: !result.error,
      detail: result.error ? result.error.message : String(result.count ?? 0) + " record(s) accessible",
    })));
    setCheckedAt(new Date().toISOString());
    setChecking(false);
  }

  return <div className="subpage">
    <div className="eyebrow">CONFIGURATION &amp; OPERATIONS</div>
    <h1>Workspace settings</h1>
    <p className="page-subtitle">Control your Monitor workspace, inspect the shared StudySpace services and review the safeguards applied to learner accounts.</p>

    <div className="panel settings-card monitor-dark-appearance"><div className="panel-heading"><div><h2>Appearance</h2><p>Study Space Monitor uses the same high-contrast dark interface on every device.</p></div><Moon size={19}/></div><span className="connection-pill"><i/> Dark theme active</span></div>

        <NotificationCenter />
        <NotificationPreferencesPanel />

    <div className="panel settings-card">
      <div className="panel-heading"><div><h2>Administrator security</h2><p>Change the password for the account that controls StudySpace Monitor. MFA remains mandatory.</p></div><LockKeyhole size={19}/></div>
      {googleOAuthEnabled && <div className="setting-row"><div><strong>Google account</strong><span>{googleLinked ? 'A Google identity is linked to this administrator account.' : 'Link your Google account for faster future sign-in. Administrator role checks and MFA remain mandatory.'}</span></div><button type="button" className="secondary-button" onClick={() => void connectAdminGoogle()} disabled={!supabaseConfigured || googleLinkBusy || googleLinked}><Link2 size={15}/>{googleLinked ? 'Google connected' : googleLinkBusy ? 'Connecting…' : 'Connect Google'}</button></div>}
      {googleOAuthEnabled && googleLinkError && <p className="inline-message error-message" role="alert">{googleLinkError}</p>}
      {googleOAuthEnabled && googleLinkNotice && <p className="inline-message" role="status">{googleLinkNotice}</p>}
      <div className="settings-form-grid">
        <label>New password<input type="password" autoComplete="new-password" minLength={12} maxLength={128} value={newPassword} onChange={event => setNewPassword(event.target.value)} placeholder="At least 12 characters"/></label>
        <label>Confirm new password<input type="password" autoComplete="new-password" minLength={12} maxLength={128} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} placeholder="Enter it again"/></label>
      </div>
      {passwordError && <p className="inline-message error-message" role="alert">{passwordError}</p>}
      {passwordNotice && <p className="inline-message" role="status">{passwordNotice}</p>}
      <div className="setting-row"><div><strong>Change administrator password</strong><span>Use a unique password that you do not reuse on another service.</span></div><button type="button" className="primary-button" onClick={() => void changeAdminPassword()} disabled={!supabaseConfigured || passwordBusy || !newPassword || !confirmPassword}>{passwordBusy ? 'Updating…' : 'Update password'}</button></div>
      {sessionError && <p className="inline-message error-message" role="alert">{sessionError}</p>}
      {sessionNotice && <p className="inline-message" role="status">{sessionNotice}</p>}
      <div className="setting-row"><div><strong>Other signed-in devices</strong><span>Revoke other Monitor browser sessions without signing out this device.</span></div><button type="button" className="secondary-button" onClick={() => void signOutOtherAdminSessions()} disabled={!supabaseConfigured || sessionBusy}><LockKeyhole size={15}/>{sessionBusy ? 'Revoking…' : 'Sign out other devices'}</button></div>
    </div>

    <div className="panel settings-card">
      <div className="panel-heading"><div><h2>Study Space storage vault</h2><p>Connect the dedicated Google account for approved learning files and archives. Supabase remains the source of truth for learner records and permissions.</p></div><Database size={19}/></div>
      <div className="setting-row">
        <div><strong>{driveConnection?.connection_status === 'connected' && driveConnection?.last_health_check_at ? 'Google Drive access verified' : driveConnection?.connection_status === 'reauthorization_required' ? 'Google Drive permission required' : driveConnection?.connection_status === 'connected' ? 'Google account linked — verification pending' : 'Google Drive not connected'}</strong><span>{driveConnection?.account_email || 'Connect the dedicated Google account through Google’s secure consent screen. Your password is never shared with Study Space.'}</span></div>
        <button type="button" className="primary-button" onClick={() => void connectStudySpaceDrive()} disabled={!supabaseConfigured || driveBusy}>{driveBusy ? 'Please wait…' : driveConnection?.connection_status === 'connected' ? 'Reconnect account' : 'Connect Google Drive'}</button>
      </div>
      <div className="setting-row"><div><strong>Live Drive API verification</strong><span>{driveConnection?.last_health_check_at ? 'Last successful check ' + new Date(driveConnection.last_health_check_at).toLocaleString() : driveConnection?.connected_at ? 'Account authorised; Drive API access has not yet been verified.' : 'No Google Drive account has been authorised yet.'}</span></div><button type="button" className="secondary-button" onClick={() => void checkStudySpaceDrive()} disabled={!supabaseConfigured || driveBusy}><RefreshCw size={15}/>{driveBusy ? 'Checking…' : 'Run storage connection check'}</button></div>
      <p className="subtle-note">The check refreshes the server-held OAuth token and makes a read-only Drive API request. It does not upload, edit, share, move or delete files. File migration remains disabled until access is verified.</p>
      <div className="setting-row">
        <div><strong>Approved Drive folder structure</strong><span>{driveFolders.length} of 6 folders registered. Folder setup is restricted to the Founder and requires authenticator verification.</span></div>
        <button type="button" className="primary-button" onClick={() => void provisionStudySpaceDriveFolders()} disabled={!supabaseConfigured || driveBusy || driveConnection?.connection_status !== 'connected'}>
          {driveBusy ? 'Please wait…' : driveFolders.length === 6 ? 'Verify / repair folders' : 'Set up six folders'}
        </button>
      </div>
      {driveFolders.length > 0 && <div className="privacy-list" aria-live="polite">{driveFolders.map(folder => <p key={folder.folder_key}><span className="status-dot"/><strong>{folder.name}</strong> · Registered</p>)}</div>}

      <p className="subtle-note">The first file release is Founder-only and requires authenticator verification on the server. Uploads are limited to 25 MB and content-verifiable PDF, text, JPEG, PNG and WebP files. Encrypted Backups and Recovery and Versions remain excluded until encryption and recovery controls are implemented. Moving, sharing and deletion are not available.</p>
      <div className="settings-divider"/>
      <section className="drive-upload-panel" aria-labelledby="drive-upload-title">
        <div className="drive-upload-heading"><div><strong id="drive-upload-title">Upload an approved file</strong><p>Choose a destination and file, then select Upload and verify. Files are checked before registration.</p></div></div>
        <div className="settings-form-grid drive-upload-fields">
          <label>Destination folder<select value={driveUploadFolder} onChange={event=>setDriveUploadFolder(event.target.value)}><option value="reading_library">Reading Library</option><option value="learning_resources">Learning Resources</option><option value="approved_media">Approved Media</option><option value="monitor_archives">Monitor Archives</option></select></label>
          <label>Choose file<input id="studyspace-drive-file-picker" type="file" accept=".pdf,.txt,.jpg,.jpeg,.png,.webp,application/pdf,text/plain,image/jpeg,image/png,image/webp" onChange={event=>setDriveSelectedFile(event.target.files?.[0]??null)}/></label>
        </div>
        {driveSelectedFile&&<p className="drive-selected-file"><FileText size={16}/><span><strong>{driveSelectedFile.name}</strong><small>{(driveSelectedFile.size/1024/1024).toFixed(2)} MB selected</small></span></p>}
        <div className="drive-upload-actions">
          <button type="button" className="primary-button" onClick={()=>void uploadDriveFile()} disabled={!supabaseConfigured||driveConnection?.connection_status!=='connected'||!driveSelectedFile||driveFileBusy||driveBusy}>{driveFileBusy?'Processing…':'Upload and verify'}</button>
          <span>{driveConnection?.connection_status!=='connected'?'Connect and verify Google Drive first.':!driveSelectedFile?'Choose a file to enable upload.':'Founder authenticator verification is required.'}</span>
        </div>
      </section>
      <div className="setting-row"><div><strong>Verified file register</strong><span>{driveFiles.length} registered file{driveFiles.length===1?'':'s'} · maximum 100 shown</span></div><button type="button" className="secondary-button" onClick={()=>void refreshRegisteredDriveFiles()} disabled={driveFileBusy||driveBusy}><RefreshCw size={15}/>Refresh files</button></div>
      {driveFiles.length>0&&<div className="privacy-list" aria-live="polite">{driveFiles.map(file=><p key={file.id}><span className="status-dot"/><strong>{file.file_name}</strong> · {file.folder_key.replaceAll('_',' ')} · {(file.file_size/1024/1024).toFixed(2)} MB · SHA-256 verified <button type="button" className="secondary-button" onClick={()=>void downloadDriveFile(file)} disabled={driveFileBusy}>{driveFileBusy?'Preparing…':'Download'}</button></p>)}</div>}
      {driveError && <p className="inline-message error-message" role="alert">{driveError}</p>}
      {driveNotice && <p className="inline-message" role="status">{driveNotice}</p>}
    </div>

    <div className="panel settings-card">
      <div className="panel-heading"><div><h2>Workspace diagnostics</h2><p>Run read-only checks against the shared learner, timetable, homework and study-plan records.</p></div><Activity size={19}/></div>
      <div className="setting-row">
        <div><strong>Database access check</strong><span>{checkedAt ? "Last checked " + new Date(checkedAt).toLocaleString() : "No diagnostic run has been completed in this session."}</span></div>
        <button type="button" className="primary-button" onClick={() => void runWorkspaceChecks()} disabled={!supabaseConfigured || checking}><RefreshCw size={15}/>{checking ? "Checking…" : "Run workspace checks"}</button>
      </div>
      {checks.length > 0 && <div className="privacy-list" aria-live="polite">{checks.map(item => <p key={item.label}><span className={item.ok ? "status-dot" : "status-dot status-error"}/><strong>{item.label}:</strong> {item.ok ? "Available" : "Check failed"} · {item.detail}</p>)}</div>}
    </div>

    <div className="panel settings-card">
      <div className="panel-heading"><div><h2>Connected applications</h2><p>Student and Monitor are two interfaces to the same StudySpace backend.</p></div><BookOpen size={19}/></div>
      <div className="settings-row"><div className="settings-symbol"><GraduationCap size={19}/></div><div><strong>StudySpace Student</strong><p>Open the learner-facing planner to inspect the student experience, assignments and study timetable.</p></div><a className="secondary-button" href="https://mayendzeke.github.io/planner/" target="_blank" rel="noreferrer">Open Student app <ArrowUpRight size={14}/></a></div>
      <div className="settings-divider"/>
      <div className="settings-row"><div className="settings-symbol"><CalendarDays size={19}/></div><div><strong>Central timetable</strong><p>View only the classes and lessons you have published to learners. Open an individual learner from Learners to inspect their timetable.</p></div><button type="button" className="secondary-button" onClick={onOpenTimetable}>Open timetable <ArrowUpRight size={14}/></button></div>
    </div>

    <div className="panel settings-card">
      <div className="panel-heading"><div><h2>Platform safeguards</h2><p>Critical controls stay enforced by the backend and cannot be weakened from a browser setting.</p></div><ShieldCheck size={19}/></div>
      <div className="settings-row"><div className="settings-symbol"><LockKeyhole size={19}/></div><div><strong>Administrator MFA</strong><p>Monitor requires a verified administrator AAL2 session before showing the workspace or allowing privileged actions.</p></div><span className="connection-pill"><i/> Required</span></div>
      <div className="settings-divider"/>
      <div className="settings-row"><div className="settings-symbol"><Users size={19}/></div><div><strong>Child and guardian verification</strong><p>Under-18 access remains subject to the StudySpace guardian-verification workflow. Do not bypass pending guardian consent from the account editor.</p></div><span className="connection-pill"><i/> Enforced</span></div>
      <div className="settings-divider"/>
      <div className="settings-row"><div className="settings-symbol"><ShieldAlert size={19}/></div><div><strong>Controlled learner enrolment</strong><p>New learners self-register without a pre-issued Student ID or PIN. The server generates each Student ID and starts a 7-day free trial for eligible adult learners. After a trial or paid plan expires, an authorised administrator can issue a one-time renewal PIN tied to that learner. Minimum age 9, current Terms v9, guardian verification, rate limits and the 100-learner capacity control remain enforced.</p></div><span className="connection-pill"><i/> Open</span></div>
    </div>

    <div className="security-note"><LockKeyhole size={17}/><p><strong>Credential handling.</strong> Student IDs are generated automatically. Deliver renewal PINs and reset credentials directly to the learner. Never place a Supabase secret/service-role key, database password or function pepper in browser variables or frontend code.</p></div>
  </div>
}

export default App
