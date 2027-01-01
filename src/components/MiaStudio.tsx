import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Activity, BookOpen, CalendarDays, GraduationCap, Lightbulb, MessageCircle, Send, Trash2, ClipboardCheck, FileText, X, Library, Plus, Search, Clock3, PanelLeftClose, FileUp } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { appendMiaSourceMaterial } from '../lib/miaSourceMaterial'
import MissingMaterialsGenerator from './MissingMaterialsGenerator'
import MiaStudioMessageContent from './MiaStudioMessageContent'
import MiaAvatar from './MiaAvatar'
import './missing-materials-generator.css'
import './mia-studio-premium.css'


type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  provider?: 'Google Gemini API' | 'Cloudflare Workers AI'
  model?: string
  fallbackUsed?: boolean
  fallbackReason?: string | null
}
type SavedMiaConversation = { id: string; title: string; updatedAt: string; messages: ChatMessage[] }
type AcademicProfile = { id: string; education_level: string | null; grade: string | null; curriculum: string | null; course: string | null }
type SubjectRow = { learner_id: string; name: string }
type MiaActivity = 'lesson' | 'assessment' | 'schedule' | 'worksheet' | 'teaching' | 'support' | 'research'
type ProviderHealthSnapshot = { provider?: string; model?: string; fallbackUsed?: boolean; fallbackReason?: string | null; providerNotice?: string | null; providers?: { gemini?: { configured: boolean; model: string }; gemma?: { configured: boolean; model: string }; primary?: string; backup?: string; secondaryModel?: string }; verified?: boolean };
type LessonHandoff = { title: string; subject: string; level: string; grade: string; course: string; curriculum: string; duration: number; content: string }
type HomeworkHandoff = { level: string; grade: string; course: string; subject: string; curriculum: string; topic: string; instructions: string; sourceMaterial?: string; sourceNotes?: string; sourceFileName?: string; dueDate?: string; questionCount?: number; pointsPerQuestion?: number }
const lessonHandoffKey = 'studyspace-monitor-mia-lesson-handoff-v1'
const miaHomeworkHandoffKey = 'studyspace-monitor-homework-handoff-v1'
type GuidedDraft = {
  level: string
  grade: string
  course: string
  subject: string
  curriculum: string
  topic: string
  duration: string
  approach: string
  assessmentType: string
  marks: string
  studyHours: string
  studyDays: string
  supportFocus: string
  resourceStyle: string
  worksheetType: string
  questionCount: string
  sourceNotes: string
  sourceFileName: string
}
const activities = [
  { id: 'lesson' as const, icon: BookOpen, title: 'Prepare a lesson', description: 'Build lesson objectives, teaching steps, activities, timings and a quick assessment.' },
  { id: 'assessment' as const, icon: ClipboardCheck, title: 'Create an assessment', description: 'Generate age-appropriate questions, marks, an answer key and marking guidance.' },
  { id: 'schedule' as const, icon: CalendarDays, title: 'Plan a study schedule', description: 'Create a realistic weekly revision plan around the learner’s level and study hours.' },
  { id: 'worksheet' as const, icon: FileText, title: 'Make a worksheet', description: 'Prepare practice questions, worked examples and answers for a selected topic.' },
  { id: 'teaching' as const, icon: Lightbulb, title: 'Find teaching ideas', description: 'Explore practical, engaging activities and low-cost teaching resources.' },
  { id: 'support' as const, icon: GraduationCap, title: 'Plan learner support', description: 'Create a focused support plan for a topic, skill gap or exam-preparation need.' },
  { id: 'research' as const, icon: Library, title: 'Support college / university research', description: 'Guide tertiary learners through credible sources, citations, research and their own academic writing.' },
]
const standardLevels = ['Primary school', 'Secondary school', 'High school / Sixth form', 'College', 'University']
const commonSubjects = ['Mathematics', 'English', 'Siswati', 'Science', 'Biology', 'Chemistry', 'Physics', 'Agriculture', 'ICT / Computer Science', 'Geography', 'History', 'Business Studies', 'Economics', 'Accounting', 'French', 'Literature']
const curriculumDefaults = ['Eswatini National Curriculum', 'Cambridge IGCSE', 'Cambridge International AS & A Level', 'CAPS', 'International Baccalaureate (IB)', 'Pearson Edexcel']
const initialGuided = (): GuidedDraft => ({
  level: '', grade: '', course: '', subject: '', curriculum: '', topic: '', duration: '45',
  approach: 'Interactive explanation and guided practice', assessmentType: 'Class test', marks: '30',
  studyHours: '5', studyDays: '5 days', supportFocus: 'Understanding a difficult topic',
  resourceStyle: 'Low-cost resources', worksheetType: 'Practice worksheet', questionCount: '10',
  sourceNotes: '', sourceFileName: '',
})
const storageKey = (userId: string) => 'studyspace-monitor-mia-chat:' + userId
const conversationsKey = (userId: string) => 'studyspace-monitor-mia-conversations:' + userId
function normaliseMessages(value: unknown): ChatMessage[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is ChatMessage =>
    !!item && typeof item.id === 'string'
    && ['user', 'assistant'].includes(item.role)
    && typeof item.content === 'string'
  ).slice(-30)
}
function loadMessages(userId: string): ChatMessage[] {

  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey(userId)) || '[]')
    if (Array.isArray(parsed)) {
      const valid = parsed.filter((item): item is ChatMessage =>
        item && typeof item.id === 'string' && item.id !== 'mia-welcome'
        && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string'
      ).slice(-30)
      return valid
    }
  } catch { /* Start a clean local conversation if storage is unavailable. */ }
  return []
}
function titleForMessages(messages: ChatMessage[]): string {
  const first = messages.find(message => message.role === 'user')?.content?.trim() || ''
  return first ? (first.length > 46 ? first.slice(0, 43).trimEnd() + '…' : first) : 'New chat'
}
function loadConversations(userId: string): SavedMiaConversation[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(conversationsKey(userId)) || 'null')
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is SavedMiaConversation =>
        !!item && typeof item.id === 'string' && typeof item.title === 'string'
        && typeof item.updatedAt === 'string' && Array.isArray(item.messages)
      ).map(item => ({ ...item, messages: normaliseMessages(item.messages) }))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 40)
    }
  } catch { /* Migrate the earlier single-chat store below. */ }
  const legacy = loadMessages(userId)
  if (!legacy.length) return []
  return [{
    id: 'legacy-' + userId,
    title: titleForMessages(legacy),
    updatedAt: new Date().toISOString(),
    messages: legacy,
  }]
}
function withTimeout<T>(operation: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), timeoutMs)
    operation.then(value => { window.clearTimeout(timer); resolve(value) }, error => { window.clearTimeout(timer); reject(error) })
  })
}

async function invokeMonitorMia(body: Record<string, unknown>) {
  if (!supabase) throw new Error("The secure StudySpace connection is unavailable.");
  const current = await supabase.auth.getSession();
  if (current.error) throw current.error;
  let session = current.data.session;
  if (!session || (session.expires_at && session.expires_at * 1000 <= Date.now() + 60_000)) {
    const refreshed = await supabase.auth.refreshSession();
    if (refreshed.error) throw refreshed.error;
    session = refreshed.data.session;
  }
  if (!session?.access_token) throw new Error("Your administrator session has expired. Sign in again to use MIΛ.");

  const invoke = (accessToken: string) => supabase!.functions.invoke("mia-monitor-assistant", {
    body,
    headers: { Authorization: "Bearer " + accessToken },
  });
  const firstAttempt = await invoke(session.access_token);
  const firstStatus = (firstAttempt.error as { context?: Response } | null)?.context?.status;
  if (firstStatus !== 401) return firstAttempt;

  // Refresh and retry once if a token was revoked or rotated after getSession().
  // Administrator AAL2 is still verified by the Edge Function on every request.
  const refreshed = await supabase.auth.refreshSession();
  if (refreshed.error || !refreshed.data.session?.access_token) return firstAttempt;
  return invoke(refreshed.data.session.access_token);
}

async function edgeError(reason: unknown): Promise<string> {
  const context = reason && typeof reason === 'object' && 'context' in reason
    ? (reason as { context?: unknown }).context : undefined
  if (context instanceof Response) {
    try {
      const payload = await context.clone().json() as { error?: unknown; message?: unknown }
      if (typeof payload.error === 'string' && payload.error.trim()) return payload.error
      if (typeof payload.message === 'string' && payload.message.trim()) return payload.message
    } catch { /* Fall through to the original error. */ }
    return 'MIΛ could not complete the request (HTTP ' + context.status + ').'
  }
  return reason instanceof Error ? reason.message : 'MIΛ could not complete the request. Check your connection and try again.'
}
const unique = (values: (string | null | undefined)[]) => Array.from(new Set(values.map(value => value?.trim()).filter((value): value is string => !!value))).sort((a, b) => a.localeCompare(b))
async function readMiaSourceFile(file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) throw new Error('Choose a source file smaller than 5 MB.')
  const extension = file.name.split('.').pop()?.toLowerCase() || ''
  if (['txt', 'md', 'csv'].includes(extension) || file.type.startsWith('text/')) {
    const text = (await file.text()).trim().slice(0, 18000)
    if (text.length < 20) throw new Error('This file contains too little readable text. Paste the relevant notes instead.')
    return text
  }
  if (extension === 'pdf' || file.type === 'application/pdf') {
    const pdfjs = await import('pdfjs-dist')
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
    const document = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
    try {
      const pages: string[] = []
      for (let number = 1; number <= Math.min(document.numPages, 20); number += 1) {
        const page = await document.getPage(number)
        const content = await page.getTextContent()
        const words = content.items.map((item: unknown) => {
          if (!item || typeof item !== 'object' || !('str' in item)) return ''
          const value = (item as { str?: unknown }).str
          return typeof value === 'string' ? value : ''
        }).filter(Boolean)
        pages.push(words.join(' '))
        if (pages.join('\n').length >= 18000) break
      }
      const text = pages.join('\n').slice(0, 18000).trim()
      if (text.length < 30) throw new Error('This PDF has no selectable text. It may be scanned. Paste readable notes here or upload individual page images in Student MIΛ; this Monitor workspace does not perform OCR.')
      return text
    } finally {
      await document.destroy()
    }
  }
  throw new Error('Supported source uploads are PDF, TXT, Markdown and CSV. You can also paste notes directly.')
}

export default function MiaStudio() {
  const [userId, setUserId] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [conversations, setConversations] = useState<SavedMiaConversation[]>([])
  const [selectedConversationId, setSelectedConversationId] = useState('')
  const [conversationSearch, setConversationSearch] = useState('')
  const [historyOpen, setHistoryOpen] = useState(() => window.matchMedia('(min-width: 900px)').matches)
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 900px)');
    const syncHistoryForViewport = () => setHistoryOpen(!mobile.matches);
    mobile.addEventListener('change', syncHistoryForViewport);
    syncHistoryForViewport();
    return () => mobile.removeEventListener('change', syncHistoryForViewport);
  }, []);

  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [providerHealth, setProviderHealth] = useState<ProviderHealthSnapshot | null>(null)
  const [providerHealthError, setProviderHealthError] = useState('')
  const [checkingProviders, setCheckingProviders] = useState(false)
  const [profiles, setProfiles] = useState<AcademicProfile[]>([])
  const [subjectRows, setSubjectRows] = useState<SubjectRow[]>([])
  const [profileNotice, setProfileNotice] = useState('')
  const [activeGuide, setActiveGuide] = useState<MiaActivity | null>(null)
  const [toolsOpen, setToolsOpen] = useState(false)
  const [guided, setGuided] = useState<GuidedDraft>(initialGuided)
  const [sourceFileError, setSourceFileError] = useState('')
  const sourceFileInputRef = useRef<HTMLInputElement>(null)
  const [subjectManual, setSubjectManual] = useState(false)
  const [curriculumManual, setCurriculumManual] = useState(false)
  const [gradeManual, setGradeManual] = useState(false)
  const [courseManual, setCourseManual] = useState(false)
  const [lessonHandoff, setLessonHandoff] = useState<LessonHandoff | null>(null)
  const [homeworkHandoff, setHomeworkHandoff] = useState<HomeworkHandoff | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    let alive = true
    async function restore() {
      if (!supabase) { setError('StudySpace is not connected to its secure AI service.'); return }
      const [{ data, error: authError }, { data: profileData, error: profileError }, { data: subjectsData, error: subjectsError }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from('profiles').select('id,education_level,grade,curriculum,course').eq('role', 'learner').eq('account_status', 'active'),
        supabase.from('student_subjects').select('learner_id,name').order('name'),
      ])
      if (!alive) return
      if (authError || !data.user) { setError('Sign in again to use MIΛ.'); return }
      setUserId(data.user.id)
      const savedConversations = loadConversations(data.user.id)
      setConversations(savedConversations)
      if (savedConversations[0]) {
        setSelectedConversationId(savedConversations[0].id)
        setMessages(savedConversations[0].messages)
      }
      if (!profileError) setProfiles((profileData ?? []) as AcademicProfile[])
      else setProfileNotice('Some learner profile options could not be loaded. Standard education-level options are still available.')
      if (!subjectsError) setSubjectRows(((subjectsData ?? []) as SubjectRow[]).filter(row => !!row.name?.trim()))
      else setProfileNotice('Registered subject options could not be loaded. You can still choose a common subject or enter one manually.')
    }
    void restore()
    return () => { alive = false }
  }, [])

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages, busy])

  useEffect(() => {
    if (!activeGuide) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setActiveGuide(null) }
    window.addEventListener('keydown', closeOnEscape)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', closeOnEscape) }
  }, [activeGuide])

  const saveMessages = (next: ChatMessage[]) => {
    setMessages(next)
    if (!userId) return
    const id = selectedConversationId || crypto.randomUUID()
    setSelectedConversationId(id)
    const existing = conversations.find(item => item.id === id)
    const firstUserMessage = next.find(item => item.role === 'user')?.content || ''
    const title = existing?.title && existing.title !== 'New chat'
      ? existing.title
      : titleForMessages(firstUserMessage ? [{ id: 'title', role: 'user', content: firstUserMessage }] : next)
    const saved: SavedMiaConversation = {
      id,
      title,
      updatedAt: new Date().toISOString(),
      messages: next.slice(-30),
    }
    const updated = [saved, ...conversations.filter(item => item.id !== id)]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 40)
    setConversations(updated)
    try {
      localStorage.setItem(conversationsKey(userId), JSON.stringify(updated))
      localStorage.setItem(storageKey(userId), JSON.stringify(next.slice(-30)))
    } catch { /* The current conversation remains available for this session. */ }
  }

  const startNewConversation = () => {
    if (busy) return
    const fresh: SavedMiaConversation = {
      id: crypto.randomUUID(), title: 'New chat', updatedAt: new Date().toISOString(), messages: [],
    }
    const updated = [fresh, ...conversations].slice(0, 40)
    setConversations(updated)
    setSelectedConversationId(fresh.id)
    setMessages([])
    setDraft('')
    setError('')
    setLessonHandoff(null)
    setHomeworkHandoff(null)
    setToolsOpen(true)
    setActiveGuide(null)
    try { if (userId) localStorage.setItem(conversationsKey(userId), JSON.stringify(updated)) } catch { /* Session remains usable. */ }
    inputRef.current?.focus()
  }

  const openSavedConversation = (conversation: SavedMiaConversation) => {
    if (busy || conversation.id === selectedConversationId) return
    setSelectedConversationId(conversation.id)
    setMessages(conversation.messages)
    setDraft('')
    setError('')
    setLessonHandoff(null)
    setHomeworkHandoff(null)
    setActiveGuide(null)
    setToolsOpen(false)
  }

  const deleteSavedConversation = (id: string) => {
    if (busy) return
    const updated = conversations.filter(item => item.id !== id)
    setConversations(updated)
    try { if (userId) localStorage.setItem(conversationsKey(userId), JSON.stringify(updated)) } catch { /* The visible list is still updated. */ }
    if (id === selectedConversationId) {
      const next = updated[0]
      setSelectedConversationId(next?.id || '')
      setMessages(next?.messages || [])
      setDraft('')
      setError('')
      setLessonHandoff(null)
      setHomeworkHandoff(null)
    }
  }

  const checkProviderHealth = async () => {
    if (!supabase || !userId || checkingProviders) return;
    setCheckingProviders(true);
    setProviderHealthError('');
    try {
      const { data, error: invokeError } = await withTimeout(invokeMonitorMia({ action: 'healthcheck' }), 45_000, 'The provider health check timed out after 45 seconds. Try again.');
      if (invokeError) throw new Error(await edgeError(invokeError));
      if (!data?.success || !data?.verified) throw new Error(typeof data?.error === 'string' ? data.error : 'The AI providers did not return a verified test response.');
      setProviderHealth(data as ProviderHealthSnapshot);
    } catch (reason) {
      setProviderHealth(null);
      setProviderHealthError(await edgeError(reason));
    } finally {
      setCheckingProviders(false);
    }
  };

  const sendMessage = async (value: string, includeHistory = true, lessonContext?: Omit<LessonHandoff, 'content'>, homeworkContext?: HomeworkHandoff) => {
    const clean = value.trim()
    if (!clean || busy || !supabase || !userId) return
    setError('')
    setDraft('')
    setBusy(true)
    const previousMessages = messages
    const history = includeHistory ? previousMessages.filter(item => item.id !== 'mia-welcome').slice(-12) : []
    const next = [...previousMessages, { id: crypto.randomUUID(), role: 'user' as const, content: clean }]
    saveMessages(next)
    try {
      const longOutput = /Task:\s*(?:Prepare a lesson|Create an assessment|Make a worksheet)/i.test(clean)
      const { data, error: invokeError } = await withTimeout(invokeMonitorMia({
        message: clean, history: history.map(item => ({ role: item.role, content: item.content })),
      }), longOutput ? 120_000 : 45_000, longOutput
        ? 'MIΛ did not finish the longer task within 120 seconds. Your message has been restored so you can retry.'
        : 'MIΛ did not respond within 45 seconds. Your message has been restored so you can retry.');
      if (invokeError) throw new Error(await edgeError(invokeError))
      if (!data?.success || typeof data.reply !== 'string' || !data.reply.trim()) {
        throw new Error(typeof data?.error === 'string' ? data.error : 'MIΛ did not return a usable response.')
      }
      const provider = data.provider === 'Google Gemini API' || data.provider === 'Cloudflare Workers AI' ? data.provider : undefined
      const model = typeof data.model === 'string' ? data.model : undefined
      const completed = [...next, {
        id: crypto.randomUUID(),
        role: 'assistant' as const,
        content: data.reply,
        provider,
        model,
        fallbackUsed: data.fallbackUsed === true,
        fallbackReason: typeof data.fallbackReason === 'string' ? data.fallbackReason : null,
      }]
      saveMessages(completed)
      if (lessonContext) setLessonHandoff({ ...lessonContext, content: data.reply })
      if (homeworkContext) {
        const originalNotes = homeworkContext.sourceNotes?.trim()
        const sourceMaterial = originalNotes
          ? 'Original user-provided lesson notes (' + (homeworkContext.sourceFileName || 'pasted notes') + '):\n' + originalNotes
          : data.reply
        setHomeworkHandoff({ ...homeworkContext, sourceMaterial: sourceMaterial.slice(0, 26000) })
      }
    } catch (reason) {
      setError(await edgeError(reason))
      setDraft(clean)
      saveMessages(previousMessages)
    } finally {
      setBusy(false)
      inputRef.current?.focus()
    }
  }

  const send = async (event: FormEvent) => {
    event.preventDefault()
    await sendMessage(draft)
  }

  const openGuide = (activity: MiaActivity) => {
    setGuided(initialGuided())
    setSourceFileError('')
    setSubjectManual(false)
    setCurriculumManual(false)
    setGradeManual(false)
    setCourseManual(false)
    setActiveGuide(activity)
  }

  const guideProfiles = useMemo(() => {
    const levelRows = profiles.filter(item => item.education_level === guided.level)
    const courseRows = guided.course ? levelRows.filter(item => item.course === guided.course) : levelRows
    return guided.grade ? courseRows.filter(item => item.grade === guided.grade) : courseRows
  }, [profiles, guided.level, guided.course, guided.grade])
  const levelOptions = unique([...standardLevels, ...profiles.map(item => item.education_level)])
  const showResearchSupport = profiles.some(item => /college|university|tertiary/i.test(item.education_level || ''))
  const levelRows = profiles.filter(item => item.education_level === guided.level)
  const courseOptions = unique(levelRows.map(item => item.course))
  const courseRows = guided.course && !courseManual ? levelRows.filter(item => item.course === guided.course) : levelRows
  const profileGradeOptions = unique(courseRows.map(item => item.grade))
  const defaultGrades: Record<string, string[]> = {
    'Primary school': ['Grade 1','Grade 2','Grade 3','Grade 4','Grade 5','Grade 6','Grade 7'],
    'Secondary school': ['Form 1','Form 2','Form 3'],
    'High school / Sixth form': ['Form 4','Form 5','Lower Sixth','Upper Sixth'],
    College: ['Year 1','Year 2','Year 3','Year 4'],
    University: ['Year 1','Year 2','Year 3','Year 4','Postgraduate'],
  }
  const gradeOptions = profileGradeOptions.length ? profileGradeOptions : (defaultGrades[guided.level] || [])
  const scopedRows = guided.grade ? courseRows.filter(item => item.grade === guided.grade) : courseRows
  const scopedIds = new Set(scopedRows.map(item => item.id))
  const registeredSubjects = unique(subjectRows.filter(item => scopedIds.has(item.learner_id)).map(item => item.name))
  const subjectOptions = unique([...registeredSubjects, ...commonSubjects])
  const curriculumOptions = unique([...scopedRows.map(item => item.curriculum), ...curriculumDefaults])

  const setGuideField = (patch: Partial<GuidedDraft>) => setGuided(current => ({ ...current, ...patch }))
  const handleGuidedSourceFile = async (file: File) => {
    setSourceFileError('')
    try {
      const notes = await readMiaSourceFile(file)
      setGuideField({ sourceNotes: notes, sourceFileName: file.name })
    } catch (reason) {
      setSourceFileError(reason instanceof Error ? reason.message : 'MIΛ could not read this source file.')
    }
  }
  const buildGuidedRequest = () => {
    const activity = activities.find(item => item.id === activeGuide)
    const academic = [
      guided.level && 'Education level: ' + guided.level,
      guided.grade && 'Grade / year: ' + guided.grade,
      guided.course && 'Course / programme: ' + guided.course,
      guided.subject && 'Subject / module: ' + guided.subject,
      guided.curriculum && 'Curriculum / syllabus: ' + guided.curriculum,
      guided.topic.trim() && 'Topic / learning focus: ' + guided.topic.trim(),
    ].filter(Boolean).join('\n')
    let requirements = ''
    if (activeGuide === 'lesson') requirements = 'Prepare a complete ' + guided.duration + '-minute lesson. Teaching approach: ' + guided.approach + '. Format the response as Markdown using these exact headings in this order: ## Lesson overview, ## Learning objectives, ## Timed lesson sequence, ## Teacher and learner activities, ## Resources, ## Differentiation, ## Lesson checkpoints, ## Formative assessment and answers, ## Homework. Put the content directly under each heading. Make objectives measurable, use realistic timings, keep lesson checkpoints to 3–5 short items, and include answers for the formative assessment.'
    if (activeGuide === 'assessment') requirements = 'Create a ' + guided.assessmentType.toLowerCase() + ' worth ' + guided.marks + ' marks using exactly ' + guided.questionCount + ' questions. Include clear instructions, a balanced range of question types and difficulty, marks per question that add up to the requested total, a complete answer key and a practical marking guide.'
    if (activeGuide === 'schedule') requirements = 'Create a realistic weekly study and revision schedule for ' + guided.studyHours + ' hours per week across ' + guided.studyDays + '. Include focused blocks, short breaks, spaced review, practice questions and a weekly progress check. Do not invent school timetable details.'
    if (activeGuide === 'worksheet') requirements = 'Create a ' + guided.worksheetType.toLowerCase() + ' with ' + guided.questionCount + ' questions. Use age-appropriate language, a gradual increase in difficulty, worked examples where useful, and a complete answer key.'
    if (activeGuide === 'teaching') requirements = 'Suggest at least five practical ways to teach this topic. Resource preference: ' + guided.resourceStyle + '. Include a short activity sequence, materials, learner participation, differentiation and a quick way to check understanding.'
    if (activeGuide === 'support') requirements = 'Design a supportive teaching and learning plan. Main need: ' + guided.supportFocus + '. Include likely learning barriers, a short intervention sequence, accessible practice, ways to check progress and next steps. Avoid labelling or making assumptions about a learner.'
    if (activeGuide === 'research') requirements = 'Act as an academic research coach for a college/university learner, not a ghostwriter. Prioritise a credible source plan and references before writing guidance. First identify the research question and key concepts; then provide a source-search strategy (Google Scholar, subject databases, library catalogue, official and institutional sources as appropriate), search terms, source-evaluation criteria and a shortlist of reliable sources with full bibliographic details, DOI/stable URL only when known and verifiable. Never fabricate references or claim to have verified a source that you cannot verify. Use the referencing style specified by the institution; if unknown, ask or label APA 7 as provisional. Provide example in-text citations and reference-list formatting, explain the evidence and limitations, propose a thesis and outline, and give a brief illustrative example only. Do not write a complete assignment, essay or report for submission. Include a section explaining the concepts, a student-authored work checklist and 2–3 questions to check understanding. The learner must read the sources and write their own analysis.'
    const basePrompt = 'Act as MIΛ, the StudySpace teaching assistant. Use the following selected academic context and do not ask me to re-enter it:\n' + (academic || 'Education context not yet specified.') + '\n\nTask: ' + (activity?.title || 'Teaching support') + '\n' + requirements + '\n\nWrite in clear, well-structured sections. Keep the material age-appropriate and practical. State any assumptions and ask only for information that is genuinely essential. Do not invent curriculum requirements.'
    return appendMiaSourceMaterial(basePrompt, guided.sourceNotes, guided.sourceFileName)
  }
  const submitGuide = () => {
    if (!activeGuide || !guided.topic.trim()) return
    if (activeGuide === 'lesson' && (!guided.level || !guided.subject.trim())) return
    if ((activeGuide === 'assessment' || activeGuide === 'worksheet') && (!guided.level || !guided.grade || !guided.subject.trim())) return
    if (activeGuide === 'research' && (!/college|university|tertiary/i.test(guided.level) || !guided.subject.trim())) return
    const prompt = buildGuidedRequest()
    const lessonContext = activeGuide === 'lesson' ? {
      title: guided.topic.trim(), subject: guided.subject, level: guided.level, grade: guided.grade,
      course: guided.course, curriculum: guided.curriculum, duration: Number(guided.duration) || 45,
    } : undefined
    const homeworkContext = activeGuide === 'assessment' || activeGuide === 'worksheet' ? {
      title: guided.topic.trim(), subject: guided.subject, level: guided.level, grade: guided.grade,
      course: guided.course, curriculum: guided.curriculum, topic: guided.topic.trim(),
      instructions: 'MIΛ ' + (activeGuide === 'assessment' ? guided.assessmentType : guided.worksheetType) + ' · ' + (activeGuide === 'assessment' ? guided.marks + ' marks · ' : '') + guided.questionCount + ' requested questions. Use this generated material as source guidance when creating an interactive question set.',
      questionCount: Number(guided.questionCount) || 10,
      pointsPerQuestion: activeGuide === 'assessment' ? Math.max(0.25, Number(guided.marks) / Math.max(1, Number(guided.questionCount) || 10)) : 1,
      sourceNotes: guided.sourceNotes,
      sourceFileName: guided.sourceFileName,
    } : undefined
    setLessonHandoff(null)
    setHomeworkHandoff(null)
    setActiveGuide(null)
    setToolsOpen(false)
    void sendMessage(prompt, false, lessonContext, homeworkContext)
  }

  const openLessonInClassroom = () => {
    if (!lessonHandoff) return
    try {
      localStorage.setItem(lessonHandoffKey, JSON.stringify({ ...lessonHandoff, createdAt: new Date().toISOString() }))
      setLessonHandoff(null)
      window.dispatchEvent(new CustomEvent('studyspace-open-classroom-studio'))
    } catch {
      setError('The lesson draft could not be handed to Classroom Studio. Check browser storage and try again.')
    }
  }

  const openHomeworkInClassroom = () => {
    if (!homeworkHandoff) return
    try {
      localStorage.setItem(miaHomeworkHandoffKey, JSON.stringify({ ...homeworkHandoff, createdAt: new Date().toISOString() }))
      setHomeworkHandoff(null)
      window.dispatchEvent(new CustomEvent('studyspace-open-homework-builder'))
    } catch {
      setError('The MIΛ assessment could not be handed to the interactive homework builder. Check browser storage and try again.')
    }
  }

  const clearConversation = () => {
    saveMessages([])
    setError('')
    setLessonHandoff(null)
    setHomeworkHandoff(null)
    setToolsOpen(true)
  }

  return (
    <section className="mia-page">
      <div className="mia-hero">
        <div className="mia-brand-mark"><MiaAvatar size={36}/></div>
        <div className="mia-hero-copy">
          <span className="eyebrow">MAYENDZEKE'S ARTIFICIAL INTELLIGENCE</span>
          <h1>MIΛ <span>· Your StudySpace companion</span></h1><small className="mia-powered-by">Powered by Λ Consortium</small>
          <p>Prepare lessons, build assessments, support learners and turn curriculum needs into review-ready teaching material.</p>
        </div>
        <div className="mia-availability"><i/> Administrator assistant</div>
      </div>

      <div className="mia-provider-banner" role="note">
        <strong>Hybrid AI · Gemini primary · Gemma 4 fallback</strong>
        <span>Gemini is attempted first; Gemma 4 takes over automatically when Gemini cannot complete a request. Every reply shows the provider and model that actually answered. Search-grounded research remains Gemini-verified.</span>
      </div>

      {providerHealth && <div className="mia-provider-health-panel" role="status">
        <div className="mia-provider-health-top">
          <strong><Activity size={16}/>{providerHealth.fallbackUsed ? 'Gemma 4 fallback verified · Gemini primary unavailable' : 'Gemini primary response verified'}</strong>
          <span>Last test answered by {providerHealth.provider} · {providerHealth.model}</span>
        </div>
        <div className="mia-provider-health-grid">
          <span><strong>Gemini · Primary</strong><small>{providerHealth.providers?.gemini?.configured
            ? `${providerHealth.providers.gemini.model} · API key configured · ${providerHealth.fallbackUsed ? (providerHealth.fallbackReason || 'did not complete the last live test') : 'live response verified'}`
            : 'Not configured · add GEMINI_API_KEY to Supabase Edge Function secrets'}</small></span>
          <span><strong>Cloudflare Workers AI · Gemma 4</strong><small>{providerHealth.providers?.gemma?.configured
            ? `${providerHealth.providers.gemma.model} · ${providerHealth.fallbackUsed ? 'successfully answered the last live test' : 'configured and ready as automatic backup'}`
            : 'Not configured · add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN to Supabase Edge Function secrets'}</small></span>
        </div>
        {providerHealth.fallbackReason && <p>Gemini status: {providerHealth.fallbackReason}</p>}
      </div>}
      {providerHealthError && <p className="mia-error" role="alert">{providerHealthError}</p>}
      <div className={"mia-workspace mia-chat-workspace" + (historyOpen ? " history-open" : " history-collapsed")}>
        <aside className="mia-chat-history" aria-label="MIΛ conversation history">
          <div className="mia-chat-history-top"><div><span>YOUR WORKSPACE</span><strong>Conversations</strong></div></div>
          <label className="mia-chat-history-search"><Search size={15}/><input value={conversationSearch} onChange={event => setConversationSearch(event.target.value)} placeholder="Search conversations…" aria-label="Search MIΛ conversations"/></label>
          <div className="mia-chat-history-label"><span>RECENT</span><span>{conversations.length}</span></div>
          <div className="mia-chat-history-list">
            {conversations.filter(item => item.title.toLocaleLowerCase().includes(conversationSearch.trim().toLocaleLowerCase())).map(item => (
              <div className={"mia-chat-history-row" + (item.id === selectedConversationId ? " is-active" : "")} key={item.id}>
                <button type="button" className="mia-chat-history-open" onClick={() => openSavedConversation(item)} disabled={busy} title={item.title}>
                  <MessageCircle size={15}/>
                  <span><strong>{item.title}</strong><small><Clock3 size={11}/> {new Date(item.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</small></span>
                </button>
                <button type="button" className="mia-chat-history-delete" onClick={() => deleteSavedConversation(item.id)} disabled={busy} aria-label={"Delete " + item.title} title="Delete conversation"><Trash2 size={13}/></button>
              </div>
            ))}
            {!conversations.length && <p className="mia-chat-history-empty">Your saved conversations will appear here.</p>}
            {!!conversations.length && !conversations.some(item => item.title.toLocaleLowerCase().includes(conversationSearch.trim().toLocaleLowerCase())) && <p className="mia-chat-history-empty">No conversations match your search.</p>}
          </div>
          <div className="mia-chat-history-footer"><span className="mia-history-status-dot"/><span>Saved on this Monitor device</span></div>
        </aside>
        {historyOpen && <button type="button" className="mia-history-scrim" aria-label="Close conversation history" onClick={() => setHistoryOpen(false)}/>}
        <section className="mia-chat-main-column">
        <div className="mia-chat-heading">
          <div className="mia-chat-heading-title"><button type="button" className="mia-history-toggle" onClick={() => setHistoryOpen(value => !value)} aria-expanded={historyOpen} aria-label={historyOpen ? "Hide conversation history" : "Show conversation history"} title="Toggle conversation history"><PanelLeftClose size={17}/></button><span><strong><MiaAvatar size={22}/> MIΛ conversation</strong><small>{conversations.find(item => item.id === selectedConversationId)?.title || "Start a new conversation or choose one from your history."}</small></span></div>
          <div className="mia-chat-tools">
            <button type="button" className="secondary-button mia-new-chat" onClick={startNewConversation} disabled={busy}><Plus size={14}/> New chat</button>
            <button type="button" className="secondary-button mia-tools-toggle" onClick={() => setToolsOpen(value => !value)} aria-expanded={toolsOpen} aria-controls="mia-guided-launch"><Lightbulb size={14}/>{toolsOpen ? 'Hide tools' : 'Guided tools'}</button>
            <button type="button" className="secondary-button" onClick={() => void checkProviderHealth()} disabled={checkingProviders || !userId}><Activity size={14}/>{checkingProviders ? 'Checking AI…' : 'AI status'}</button>
            {messages.length > 0 && <button type="button" className="secondary-button" onClick={clearConversation}><Trash2 size={14}/> Clear chat</button>}
          </div>
        </div>

        {(!messages.length || toolsOpen) && <div className="mia-guided-launch" id="mia-guided-launch">
          <div><strong>Start a guided task</strong><span>These options stay available while you chat with MIΛ.</span></div>
          <div className="mia-prompt-grid">
            {activities.filter(item => item.id !== 'research' || showResearchSupport).map(({ id, icon: Icon, title, description }) => (
              <button type="button" key={id} className="mia-prompt-card" onClick={() => openGuide(id)}>
                <span><Icon size={18}/></span><strong>{title}</strong><small>{description}</small><em>Choose options <span aria-hidden="true">→</span></em>
              </button>
            ))}
          </div>
        </div>}

        <div className="mia-message-list" ref={scrollRef} aria-live="polite">
          {messages.map(item => (
            <article key={item.id} className={'mia-message mia-message-' + item.role}>
              <span className="mia-message-avatar">{item.role === 'assistant' ? <MiaAvatar size={24}/> : 'You'}</span>
              <div className="mia-message-bubble">
                <small>{item.role === 'assistant' ? 'MIΛ' : 'YOU'}</small>
                {item.role === 'assistant' && item.provider && <div className="mia-provider-attribution" data-fallback={item.fallbackUsed ? 'true' : 'false'} aria-label={item.fallbackUsed ? 'Answered by Gemma 4 automatic fallback' : item.provider === 'Google Gemini API' ? 'Answered by Gemini primary' : 'Answered by Cloudflare Workers AI'}>
                  <strong>{item.provider === 'Google Gemini API' ? 'GEMINI · PRIMARY' : item.fallbackUsed ? 'GEMMA 4 · AUTOMATIC FALLBACK' : 'CLOUDFLARE WORKERS AI'}</strong>
                  {item.model && <span>{item.model}</span>}
                  {item.fallbackReason && <small>Gemini: {item.fallbackReason}</small>}
                </div>}
                {item.role === 'assistant'
                  ? <MiaStudioMessageContent content={item.content}/>
                  : <p className="monitor-mia-user-content">{item.content}</p>}
              </div>
            </article>
          ))}
          {busy && <article className="mia-message mia-message-assistant"><span className="mia-message-avatar"><MiaAvatar size={24}/></span><div className="mia-message-bubble"><small>MIΛ</small><p className="mia-thinking">Trying Gemini first · Gemma 4 is ready as automatic fallback…</p></div></article>}
        </div>

        {lessonHandoff && <div className="mia-lesson-handoff"><div><strong><BookOpen size={16}/> Your lesson draft is ready</strong><p>MIΛ has prepared the lesson content. Open it in Classroom Studio to edit, save locally or publish it to selected learners.</p></div><button type="button" className="primary-button" onClick={openLessonInClassroom}>Create in Classroom Studio <span aria-hidden="true">→</span></button></div>}
        {homeworkHandoff && <div className="mia-lesson-handoff"><div><strong><ClipboardCheck size={16}/> Your interactive assessment draft is ready</strong><p>Convert MIΛ's generated material into a question-by-question student form. You can edit questions, set recipients and due dates, review the answer key, then publish it through StudySpace Homework.</p></div><button type="button" className="primary-button" onClick={openHomeworkInClassroom}>Build interactive homework <span aria-hidden="true">→</span></button></div>}
        {error && <p className="mia-error" role="alert">{error}</p>}
        {profileNotice && <p className="mia-profile-notice" role="status">{profileNotice}</p>}
        <form className="mia-compose" onSubmit={send}>
          <textarea
            ref={inputRef}
            value={draft}
            onChange={event => setDraft(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendMessage(draft) } }}
            placeholder="Only for a custom request or a detail that is not available in the options above…"
            rows={2}
            maxLength={4000}
            disabled={busy || !userId}
            aria-label="Custom message to MIΛ"
          />
          <div className="mia-compose-footer">
            <span>Enter to send · Shift + Enter for a new line · Do not include learner names, IDs or private personal information.</span>
            <button className="primary-button" type="submit" disabled={busy || !draft.trim() || !userId}><Send size={15}/>{busy ? 'Working…' : 'Send to MIΛ'}</button>
          </div>
        </form>
        <p className="mia-disclaimer">Guided choices use academic profile details and registered subjects already in StudySpace. Only selected academic details, the topic and task settings are included in a guided request; learner names and IDs are not sent. MIΛ does not change accounts, subscriptions, timetables or assessments. Review generated teaching material before sharing it.</p>
        </section>
      </div>
      <details className="mia-materials-disclosure">
        <summary><Library size={17}/><span><strong>Prepare missing learner materials</strong><small>Check existing resources and submit a new resource for educator review.</small></span><Plus size={16}/></summary>
        <MissingMaterialsGenerator />
      </details>

      {activeGuide && (
        <div className="mia-dialog-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setActiveGuide(null) }}>
          <section className="mia-guided-dialog" role="dialog" aria-modal="true" aria-labelledby="mia-guided-title">
            <header className="mia-guided-header">
              <div><span className="eyebrow">MIΛ GUIDED WORKSPACE</span><h2 id="mia-guided-title">{activities.find(item => item.id === activeGuide)?.title}</h2><p>Choose the education level and subject for a lesson. Existing grades, courses and curricula appear automatically; enter a missing detail only when necessary.</p></div>
              <button type="button" className="mia-dialog-close" onClick={() => setActiveGuide(null)} aria-label="Close guided workspace"><X size={19}/></button>
            </header>
            <div className="mia-guided-body">
              <div className="mia-guided-section-title"><strong>Academic context</strong><span>Options from active learner profiles</span></div>
              <div className="mia-guided-grid">
                <label>Education level<select value={guided.level} onChange={event => { setSubjectManual(false); setCurriculumManual(false); setGradeManual(false); setCourseManual(false); setGuideField({ level: event.target.value, grade: '', course: '', subject: '', curriculum: '' }) }}><option value="">Choose education level</option>{levelOptions.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
                {['College', 'University'].includes(guided.level) && <><label>Course / programme<select value={courseManual ? '__other__' : guided.course} onChange={event => { const other = event.target.value === '__other__'; setCourseManual(other); setGradeManual(false); setSubjectManual(false); setCurriculumManual(false); setGuideField({ course: other ? '' : event.target.value, grade: '', subject: '', curriculum: '' }) }}><option value="">All courses / programmes</option>{courseOptions.map(item => <option key={item} value={item}>{item}</option>)}<option value="__other__">Other / enter manually</option></select></label>{courseManual && <label>Enter course / programme<input value={guided.course} onChange={event => setGuideField({ course: event.target.value })} placeholder="Type the course or programme"/></label>}</>}
                <label>{guided.level === 'Primary school' ? 'Grade / class' : guided.level === 'Secondary school' ? 'Form / grade' : ['College', 'University'].includes(guided.level) ? 'Year of study' : 'Grade / year'}<select value={gradeManual ? '__other__' : guided.grade} onChange={event => { const other = event.target.value === '__other__'; setGradeManual(other); setSubjectManual(false); setCurriculumManual(false); setGuideField({ grade: other ? '' : event.target.value, subject: '', curriculum: '' }) }} disabled={!guided.level}><option value="">Any grade / year</option>{gradeOptions.map(item => <option key={item} value={item}>{item}</option>)}<option value="__other__">Other / enter manually</option></select></label>{gradeManual && <label>Enter grade / year<input value={guided.grade} onChange={event => setGuideField({ grade: event.target.value })} placeholder="Type the grade, form or year"/></label>}
                <label>Subject / module<select value={subjectManual ? '__other__' : guided.subject} onChange={event => { const other = event.target.value === '__other__'; setSubjectManual(other); setGuideField({ subject: other ? '' : event.target.value }) }} disabled={!guided.level}><option value="">Choose a subject</option>{subjectOptions.map(item => <option key={item} value={item}>{item}</option>)}<option value="__other__">Other / enter manually</option></select></label>
                {subjectManual && <label>Enter subject / module<input value={guided.subject} onChange={event => setGuideField({ subject: event.target.value })} placeholder="Type the subject or module"/></label>}
                <label>Curriculum / syllabus<select value={curriculumManual ? '__other__' : guided.curriculum} onChange={event => { const other = event.target.value === '__other__'; setCurriculumManual(other); setGuideField({ curriculum: other ? '' : event.target.value }) }}><option value="">Choose a curriculum</option>{curriculumOptions.map(item => <option key={item} value={item}>{item}</option>)}<option value="__other__">Other / enter manually</option></select></label>
                {curriculumManual && <label>Enter curriculum / syllabus<input value={guided.curriculum} onChange={event => setGuideField({ curriculum: event.target.value })} placeholder="Type the curriculum or syllabus"/></label>}
              </div>
              <p className="mia-guided-hint">{guideProfiles.length ? 'These selections match ' + guideProfiles.length + ' active learner profile(s). Registered subjects for this group are included above.' : 'No matching learner profiles are recorded for this combination yet. You can still choose common subjects and continue.'}</p>

              <div className="mia-guided-section-title"><strong>What should MIΛ work on?</strong><span>One required detail</span></div>
              <label className="mia-guided-topic">Topic / learning focus<input autoFocus value={guided.topic} onChange={event => setGuideField({ topic: event.target.value })} placeholder="e.g. Linear equations, photosynthesis, essay writing" required/></label>
              <section className="mia-guided-source" aria-label="Source notes">
                <div className="mia-guided-source-heading"><div><strong>Use supplied lesson notes</strong><small>Optional · MIΛ will use these as the primary source.</small></div><button type="button" className="secondary-button" onClick={() => sourceFileInputRef.current?.click()}><FileUp size={14}/> Upload PDF or notes</button></div>
                <input ref={sourceFileInputRef} className="mia-guided-source-file" type="file" accept=".pdf,.txt,.md,.csv,application/pdf,text/plain,text/markdown,text/csv" onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void handleGuidedSourceFile(file) }} aria-label="Upload PDF, text, Markdown or CSV notes"/>
                <textarea rows={5} value={guided.sourceNotes} onChange={event => { setSourceFileError(""); setGuideField({ sourceNotes: event.target.value, sourceFileName: event.target.value.trim() ? "Pasted notes" : "" }) }} placeholder="Paste lesson notes, teacher instructions or extracts here. You can also upload a selectable-text PDF, TXT, Markdown or CSV file."/>
                {guided.sourceFileName && <small className="mia-guided-source-file-name">Source loaded: {guided.sourceFileName}</small>}
                {sourceFileError && <p className="mia-guided-source-error" role="alert">{sourceFileError}</p>}
                <small className="mia-guided-source-note">The supplied material takes priority. Any extra explanation is kept separate as related context; scanned PDF images are not OCR-read in this workspace.</small>
              </section>

              {activeGuide === 'lesson' && <div className="mia-guided-grid mia-guided-options"><label>Lesson duration<select value={guided.duration} onChange={event => setGuideField({ duration: event.target.value })}>{['30','45','60','75','90','120'].map(value => <option key={value} value={value}>{value} minutes</option>)}</select></label><label>Teaching approach<select value={guided.approach} onChange={event => setGuideField({ approach: event.target.value })}>{['Interactive explanation and guided practice','Direct instruction','Discussion and collaborative learning','Practical / hands-on activity','Revision and exam preparation','Project-based learning'].map(value => <option key={value}>{value}</option>)}</select></label></div>}
              {activeGuide === 'assessment' && <div className="mia-guided-grid mia-guided-options"><label>Assessment type<select value={guided.assessmentType} onChange={event => setGuideField({ assessmentType: event.target.value })}>{['Class test','Short quiz','Diagnostic assessment','End-of-topic test','Exam practice','Practical assessment'].map(value => <option key={value}>{value}</option>)}</select></label><label>Total marks<select value={guided.marks} onChange={event => setGuideField({ marks: event.target.value })}>{['10','15','20','30','40','50','60','80','100'].map(value => <option key={value} value={value}>{value} marks</option>)}</select></label><label>Number of questions<select value={guided.questionCount} onChange={event => setGuideField({ questionCount: event.target.value })}>{['5','8','10','12','15','20','25'].map(value => <option key={value}>{value}</option>)}</select></label></div>}
              {activeGuide === 'schedule' && <div className="mia-guided-grid mia-guided-options"><label>Study hours per week<select value={guided.studyHours} onChange={event => setGuideField({ studyHours: event.target.value })}>{['2','3','4','5','6','8','10','12','15'].map(value => <option key={value}>{value}</option>)}</select></label><label>Available study days<select value={guided.studyDays} onChange={event => setGuideField({ studyDays: event.target.value })}>{['2 days','3 days','4 days','5 days','6 days','7 days'].map(value => <option key={value}>{value}</option>)}</select></label></div>}
              {activeGuide === 'teaching' && <div className="mia-guided-grid mia-guided-options"><label>Resource preference<select value={guided.resourceStyle} onChange={event => setGuideField({ resourceStyle: event.target.value })}>{['Low-cost resources','No special equipment','Digital / technology-supported','Hands-on materials','A mix of approaches'].map(value => <option key={value}>{value}</option>)}</select></label></div>}
              {activeGuide === 'support' && <div className="mia-guided-grid mia-guided-options"><label>Main support need<select value={guided.supportFocus} onChange={event => setGuideField({ supportFocus: event.target.value })}>{['Understanding a difficult topic','Building foundational skills','Exam preparation and revision','Improving confidence and participation','Catching up after missed lessons','Extension for an advanced learner'].map(value => <option key={value}>{value}</option>)}</select></label></div>}
              {activeGuide === 'worksheet' && <div className="mia-guided-grid mia-guided-options"><label>Worksheet type<select value={guided.worksheetType} onChange={event => setGuideField({ worksheetType: event.target.value })}>{['Practice worksheet','Revision worksheet','Worked-example sheet','Homework exercise','Exam-style practice'].map(value => <option key={value}>{value}</option>)}</select></label><label>Number of questions<select value={guided.questionCount} onChange={event => setGuideField({ questionCount: event.target.value })}>{['5','8','10','12','15','20','25'].map(value => <option key={value}>{value}</option>)}</select></label></div>}
            </div>
            <footer className="mia-guided-footer">
              <span>Select the education level and subject for lessons. Research support is restricted to college and university learners; enter the assignment topic or question.</span>
              <div><button type="button" className="secondary-button" onClick={() => setActiveGuide(null)}>Cancel</button><button type="button" className="primary-button" disabled={!guided.topic.trim() || (activeGuide === 'lesson' && (!guided.level || !guided.subject.trim())) || (activeGuide === 'research' && (!/college|university|tertiary/i.test(guided.level) || !guided.subject.trim())) || busy || !userId} onClick={submitGuide}><MiaAvatar size={16}/> Ask MIΛ</button></div>
            </footer>
          </section>
        </div>
      )}
    </section>
  )
}
