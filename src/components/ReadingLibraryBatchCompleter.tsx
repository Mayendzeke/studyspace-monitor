import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, BookOpenCheck, CheckCircle2, Clock3, Pause, Play, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react'
import { supabase } from '../lib/supabase'
import './reading-library-batch-completer.css'

type StoredQuestion = { id: string; sort_order: number; status: string }
type StoredChapter = {
  id: string
  chapter_number: number
  title: string
  body: string
  word_count: number
  version: number
  glossary: Array<Record<string, unknown>>
  studyspace_book_chapter_questions?: StoredQuestion[]
}
type DraftBook = {
  id: string
  title: string
  status: string
  language: 'English' | 'siSwati'
  reading_length: 'short' | 'medium' | 'long'
  synopsis: string
  learning_outcomes: string[]
  studyspace_book_chapters: StoredChapter[]
}
type GeneratedQuestion = {
  question_type: string
  prompt: string
  options: unknown[]
  skill: string
  difficulty: string
  answer_key: unknown
  accepted_answers: string[]
  explanation: string
}
type WorkTarget = { chapterNumber: number; existing: StoredChapter | null }

const REQUIRED_CHAPTERS = 10
const MIN_CHAPTER_WORDS = 3000
const MAX_CHAPTER_WORDS = 5000
const GEMINI_COOLDOWN_MS = 15_000

function countWords(value: unknown): number {
  return typeof value === 'string' && value.trim() ? value.trim().split(/\s+/).filter(Boolean).length : 0
}

function remainingWork(book: DraftBook): number {
  const byNumber = new Map((book.studyspace_book_chapters || []).map(chapter => [chapter.chapter_number, chapter]))
  let remaining = 0
  for (let number = 1; number <= REQUIRED_CHAPTERS; number++) {
    const chapter = byNumber.get(number)
    if (!chapter || countWords(chapter.body) < MIN_CHAPTER_WORDS) remaining++
  }
  return remaining
}

function nextTarget(book: DraftBook): WorkTarget | null {
  const chapters = [...(book.studyspace_book_chapters || [])].sort((a, b) => a.chapter_number - b.chapter_number)
  const byNumber = new Map(chapters.map(chapter => [chapter.chapter_number, chapter]))
  for (let number = 1; number <= REQUIRED_CHAPTERS; number++) {
    const chapter = byNumber.get(number)
    if (!chapter) {
      if (chapters.some(existing => existing.chapter_number > number)) {
        throw new Error('Chapter numbering has a gap before chapter ' + number + '. Correct the sequence in Reading Library before resuming this book.')
      }
      return { chapterNumber: number, existing: null }
    }
    if (countWords(chapter.body) < MIN_CHAPTER_WORDS) return { chapterNumber: number, existing: chapter }
  }
  return null
}

async function responseError(error: unknown): Promise<{ message: string; status: number | null }> {
  const value = error as { message?: unknown; context?: Response } | null
  const status = typeof value?.context?.status === 'number' ? value.context.status : null
  let serverMessage = ''

  // Supabase FunctionsHttpError stores the actual non-2xx Response in context.
  // Read a clone so the SDK's response remains untouched.
  if (value?.context) {
    try {
      const payload = await value.context.clone().json() as { error?: unknown; message?: unknown }
      const candidate = typeof payload?.error === 'string' ? payload.error : payload?.message
      if (typeof candidate === 'string') serverMessage = candidate.trim()
    } catch {
      // Some gateway/network failures have no JSON response body.
    }
  }

  const sdkMessage = typeof value?.message === 'string' ? value.message : ''
  const genericGatewayMessage = sdkMessage === 'Edge Function returned a non-2xx status code'
  const statusFallback = status === 502
    ? 'The chapter-generation service is temporarily unavailable (HTTP 502). Saved chapters are safe; resume the batch later.'
    : status === 503
      ? 'The chapter-generation service is not configured or is temporarily unavailable (HTTP 503).'
      : status === 504
        ? 'The chapter-generation request timed out (HTTP 504). Saved chapters are safe; resume the batch to retry.'
        : status === 401 || status === 403
          ? 'Your Founder session or multi-factor verification may have expired. Sign in again and complete MFA before resuming.'
          : 'The Gemini chapter request failed' + (status ? ' (HTTP ' + status + ').' : '.')

  return {
    message: serverMessage || (genericGatewayMessage || !sdkMessage ? statusFallback : sdkMessage),
    status,
  }
}

async function loadDraftBooks(): Promise<DraftBook[]> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('studyspace_books')
    .select('id,title,status,language,reading_length,synopsis,learning_outcomes,studyspace_book_chapters(id,chapter_number,title,body,word_count,version,glossary,studyspace_book_chapter_questions(id,sort_order,status))')
    .eq('status', 'draft')
    .order('title')
  if (error) throw new Error(error.message)
  return (data || []) as unknown as DraftBook[]
}

async function savePrivateQuestion(chapterId: string, language: string, question: GeneratedQuestion, sortOrder: number, existingId?: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const payload = {
    chapter_id: chapterId,
    question_type: question.question_type,
    prompt: question.prompt,
    options: Array.isArray(question.options) ? question.options : [],
    language,
    skill: question.skill,
    difficulty: question.difficulty,
    sort_order: sortOrder,
    status: 'draft',
    updated_at: new Date().toISOString(),
  }
  const result = existingId
    ? await supabase.from('studyspace_book_chapter_questions').update(payload).eq('id', existingId).select('id').single()
    : await supabase.from('studyspace_book_chapter_questions').insert(payload).select('id').single()
  if (result.error || !result.data) throw new Error(result.error?.message || 'A comprehension question could not be saved.')
  const { error: keyError } = await supabase.rpc('save_studyspace_book_question_answer_key', {
    p_question_id: result.data.id,
    p_answer_key: question.answer_key,
    p_accepted_answers: Array.isArray(question.accepted_answers) ? question.accepted_answers : [],
    p_explanation: question.explanation || '',
  })
  if (keyError) throw new Error('A private comprehension answer key could not be saved: ' + keyError.message)
}

async function saveGeneratedChapter(book: DraftBook, target: WorkTarget, response: Record<string, unknown>) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const chapter = response.chapter as { title?: unknown; body?: unknown; word_count?: unknown; glossary?: unknown } | undefined
  const questions = response.questions as GeneratedQuestion[] | undefined
  const title = typeof chapter?.title === 'string' ? chapter.title.trim() : ''
  const body = typeof chapter?.body === 'string' ? chapter.body.trim() : ''
  const words = countWords(body)
  const glossary = Array.isArray(chapter?.glossary) ? chapter.glossary : []
  if (Number(response.chapterNumber) !== target.chapterNumber) throw new Error('The generator returned a different chapter number. Nothing was saved.')
  if (response.isRevision !== Boolean(target.existing)) throw new Error('The generator response no longer matches the manuscript chapter being updated. Refresh and resume.')
  if (title.length < 3 || words < MIN_CHAPTER_WORDS || words > MAX_CHAPTER_WORDS) {
    throw new Error('Chapter ' + target.chapterNumber + ' did not pass the 3,000–5,000-word check. Nothing was saved.')
  }
  if (glossary.length < 5 || glossary.length > 8 || !Array.isArray(questions) || questions.length !== 6) {
    throw new Error('Chapter ' + target.chapterNumber + ' did not include the required glossary and six comprehension questions.')
  }

  let chapterId = target.existing?.id || ''
  if (target.existing) {
    const existingQuestions = [...(target.existing.studyspace_book_chapter_questions || [])].sort((a, b) => a.sort_order - b.sort_order)
    for (const [index, question] of questions.entries()) {
      await savePrivateQuestion(chapterId, book.language, question, index + 1, existingQuestions[index]?.id)
    }
    const { error } = await supabase.from('studyspace_book_chapters').update({
      title, body, word_count: words, glossary,
      version: (target.existing.version || 1) + 1,
      updated_at: new Date().toISOString(),
    }).eq('id', chapterId)
    if (error) throw new Error(error.message)
  } else {
    const { data: chapterRow, error: chapterError } = await supabase.from('studyspace_book_chapters').insert({
      book_id: book.id,
      chapter_number: target.chapterNumber,
      title, body, word_count: words, version: 1, glossary,
    }).select('id').single()
    if (chapterError || !chapterRow) throw new Error(chapterError?.message || 'The new chapter could not be saved.')
    chapterId = chapterRow.id
    try {
      for (const [index, question] of questions.entries()) {
        await savePrivateQuestion(chapterId, book.language, question, index + 1)
      }
    } catch (error) {
      await supabase.from('studyspace_book_chapters').delete().eq('id', chapterId)
      throw error
    }
  }

  const { data: chapterRows, error: readError } = await supabase.from('studyspace_book_chapters')
    .select('body').eq('book_id', book.id)
  if (readError) throw new Error('Chapter saved, but the reading-time total could not be recalculated: ' + readError.message)
  const totalWords = (chapterRows || []).reduce((sum, row) => sum + countWords(row.body), 0)
  const { error: bookError } = await supabase.from('studyspace_books').update({
    estimated_read_minutes: Math.max(1, Math.ceil(totalWords / 200)),
    updated_at: new Date().toISOString(),
  }).eq('id', book.id)
  if (bookError) throw new Error('Chapter saved, but the manuscript reading-time total could not be updated: ' + bookError.message)
  return { chapterId, words }
}

export default function ReadingLibraryBatchCompleter() {
  const [books, setBooks] = useState<DraftBook[]>([])
  const [loading, setLoading] = useState(true)
  const [phase, setPhase] = useState<'idle' | 'running' | 'paused' | 'complete'>('idle')
  const [currentTitle, setCurrentTitle] = useState('')
  const [currentChapter, setCurrentChapter] = useState<number | null>(null)
  const [currentPart, setCurrentPart] = useState<string>('')
  const [savedChapters, setSavedChapters] = useState(0)
  const [plannedChapters, setPlannedChapters] = useState(0)
  const [lastMessage, setLastMessage] = useState('')
  const [error, setError] = useState('')
  const pauseRequested = useRef(false)
  const running = useRef(false)
  const mounted = useRef(true)

  async function refresh() {
    setLoading(true)
    try {
      const rows = await loadDraftBooks()
      if (mounted.current) setBooks(rows)
    } catch (reason) {
      if (mounted.current) setError(reason instanceof Error ? reason.message : 'Draft manuscripts could not be loaded.')
    } finally {
      if (mounted.current) setLoading(false)
    }
  }

  useEffect(() => {
    mounted.current = true
    void refresh()
    return () => {
      mounted.current = false
      pauseRequested.current = true
    }
  }, [])

  const eligibleBooks = useMemo(() => books.filter(book =>
    book.status === 'draft'
      && book.synopsis.trim().length >= 40
      && Array.isArray(book.learning_outcomes)
      && book.learning_outcomes.length >= 2
      && remainingWork(book) > 0
  ), [books])
  const blockedBooks = useMemo(() => books.filter(book =>
    book.status === 'draft'
      && remainingWork(book) > 0
      && (book.synopsis.trim().length < 40 || !Array.isArray(book.learning_outcomes) || book.learning_outcomes.length < 2)
  ), [books])
  const remainingChapters = useMemo(() => eligibleBooks.reduce((sum, book) => sum + remainingWork(book), 0), [eligibleBooks])
  const completedDraftBooks = books.filter(book => book.status === 'draft' && remainingWork(book) === 0).length

  async function runBatch() {
    if (!supabase || running.current || !mounted.current) return
    running.current = true
    pauseRequested.current = false
    if (mounted.current) {
      setPhase('running')
      setError('')
      setLastMessage('')
      setSavedChapters(0)
    }
    try {
      let latestBooks = await loadDraftBooks()
      if (mounted.current) setBooks(latestBooks)
      const queue = latestBooks.filter(book =>
        book.status === 'draft'
        && book.synopsis.trim().length >= 40
        && Array.isArray(book.learning_outcomes)
        && book.learning_outcomes.length >= 2
        && remainingWork(book) > 0
      )
      const planned = queue.reduce((sum, book) => sum + remainingWork(book), 0)
      if (mounted.current) setPlannedChapters(planned)
      let completed = 0
      for (const queuedBook of queue) {
        if (pauseRequested.current) break
        if (mounted.current) setCurrentTitle(queuedBook.title)
        while (!pauseRequested.current) {
          const fresh = await loadDraftBooks()
          latestBooks = fresh
          const book = fresh.find(item => item.id === queuedBook.id)
          if (!book || book.status !== 'draft') break
          let target: WorkTarget | null
          try {
            target = nextTarget(book)
          } catch (reason) {
            throw new Error(book.title + ': ' + (reason instanceof Error ? reason.message : 'Chapter ordering needs attention.'))
          }
          if (!target) break
          if (mounted.current) setCurrentChapter(target.chapterNumber)
          if (mounted.current) setBooks(fresh)

          let sessionId = ''
          let preparedChapter: Record<string, unknown> | null = null
          while (!preparedChapter) {
            const { data, error: invokeError } = await supabase.functions.invoke('mia-monitor-assistant', {
              body: sessionId
                ? { action: 'prepare_story_chapter_part', sessionId }
                : { action: 'prepare_story_chapter_part', bookId: book.id, chapterNumber: target.chapterNumber },
            })
            if (invokeError) {
              const failure = await responseError(invokeError)
              if (failure.status === 429 || /429|quota|rate.?limit|resource_exhausted/i.test(failure.message)) {
                throw new Error('GEMINI_QUOTA: Gemini Free Tier has reached its current request limit. Completed private sections and saved chapters are safe. Resume the batch when the free-tier quota is available again.')
              }
              throw new Error(failure.message)
            }
            if (!data?.success) throw new Error(typeof data?.error === 'string' ? data.error : 'Gemini did not return a valid chapter section.')
            if (typeof data.sessionId === 'string') sessionId = data.sessionId
            if (data.ready === true) {
              preparedChapter = data as Record<string, unknown>
              break
            }
            const completedParts = Number(data.completedParts) || 0
            const partLimit = Number(data.partLimit) || 6
            const accumulatedWords = Number(data.accumulatedWords) || 0
            if (mounted.current) {
              setCurrentPart(completedParts + ' section(s) checkpointed')
              setLastMessage(book.title + ' · Chapter ' + target.chapterNumber + ' · ' + completedParts + '/' + partLimit + ' sections saved privately (' + accumulatedWords.toLocaleString() + ' words).')
            }
            await new Promise(resolve => window.setTimeout(resolve, GEMINI_COOLDOWN_MS))
          }
          if (!preparedChapter || !sessionId) throw new Error('The chapter generator did not return a verified private checkpoint.')
          const result = await saveGeneratedChapter(book, target, preparedChapter)
          const { error: checkpointError } = await supabase.functions.invoke('mia-monitor-assistant', {
            body: { action: 'complete_story_chapter_generation_session', sessionId },
          })
          completed++
          if (mounted.current) {
            setSavedChapters(completed)
            setLastMessage(book.title + ' · Chapter ' + target.chapterNumber + ' saved (' + result.words.toLocaleString() + ' words, six draft questions and private answer keys).' + (checkpointError ? ' The private checkpoint will be cleaned up on the next refresh.' : ''))
          }
          if (mounted.current) {
            const updated = await loadDraftBooks()
            setBooks(updated)
            latestBooks = updated
          }
          if (pauseRequested.current) break
          await new Promise(resolve => window.setTimeout(resolve, GEMINI_COOLDOWN_MS))
        }
      }
      if (pauseRequested.current) {
        if (mounted.current) {
          setPhase('paused')
          setLastMessage('Batch paused safely. Saved chapters remain in the database; choose Resume to continue from the next incomplete chapter.')
        }
      } else {
        const finalRows = await loadDraftBooks()
        if (mounted.current) setBooks(finalRows)
        const stillRemaining = finalRows.reduce((sum, book) =>
          sum + (book.status === 'draft'
            && book.synopsis.trim().length >= 40
            && Array.isArray(book.learning_outcomes)
            && book.learning_outcomes.length >= 2 ? remainingWork(book) : 0), 0)
        if (mounted.current) {
          setPhase(stillRemaining === 0 ? 'complete' : 'paused')
          setLastMessage(stillRemaining === 0
            ? 'All eligible draft manuscripts now meet the ten-chapter, 3,000-word-per-chapter standard. They remain drafts pending formal educator review.'
            : 'The batch stopped before every eligible chapter was completed. Choose Resume to continue from the saved position.')
        }
      }
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'The batch stopped unexpectedly.'
      if (mounted.current) {
        setError(message.replace(/^GEMINI_QUOTA:\s*/, ''))
        setPhase('paused')
        setLastMessage('No completed chapter was rolled back. Resume to retry the first incomplete chapter.')
      }
    } finally {
      running.current = false
      if (mounted.current) {
        setCurrentTitle('')
        setCurrentChapter(null)
        setCurrentPart('')
        setLoading(false)
      }
    }
  }

  function pauseBatch() {
    pauseRequested.current = true
    setLastMessage('Pause requested. The current chapter will be saved safely before the batch stops.')
  }

  const isRunning = phase === 'running'
  return <section className="panel reading-batch-panel" aria-labelledby="reading-batch-title">
    <div className="reading-batch-header">
      <div>
        <span className="reading-batch-eyebrow"><BookOpenCheck size={14}/> MANUSCRIPT COMPLETION</span>
        <h2 id="reading-batch-title">Complete the remaining books</h2>
        <p>One chapter at a time, saved directly into Reading Library. The batch resumes from the first unfinished chapter.</p>
      </div>
      <div className="reading-batch-stat"><strong>{eligibleBooks.length}</strong><span>draft books in queue</span></div>
    </div>
    <div className="reading-batch-facts">
      <span><CheckCircle2 size={15}/> {completedDraftBooks} draft book(s) already meet the chapter-length standard</span>
      <span><Sparkles size={15}/> {remainingChapters} chapter task(s) remaining</span>
      <span><ShieldCheck size={15}/> Gemini Free Tier only · no paid fallback</span>
    </div>
    <p className="reading-batch-note">Each saved chapter contains 3,000–5,000 words, a 5–8 term glossary, six comprehension questions and private answer keys. Questions remain drafts. No manuscript is submitted for review or published by this batch.</p>
    {blockedBooks.length > 0 && <div className="reading-batch-alert"><AlertTriangle size={16}/> {blockedBooks.length} draft book(s) need a synopsis of at least 40 characters and two learning outcomes before they can enter the batch.</div>}
    {error && <div className="reading-batch-alert error" role="alert"><AlertTriangle size={16}/>{error}</div>}
    {lastMessage && <p className="reading-batch-status" role="status">{lastMessage}</p>}
    {isRunning && <div className="reading-batch-current"><span>Working on</span><strong>{currentTitle}</strong>{currentChapter && <small>Chapter {currentChapter} · {currentPart || 'preparing the next section'} · saving as draft</small>}<small>Each section has its own bounded Gemini request and private checkpoint. Keep this page open; nothing enters the Reading Library until the complete chapter passes all quality checks.</small><div className="reading-batch-progress"><span/></div></div>}
    <div className="reading-batch-footer">
      <div><strong>{savedChapters}</strong><span> chapter(s) saved this session</span>{plannedChapters > 0 && <small>of {plannedChapters} planned at the start</small>}</div>
      {isRunning
        ? <button type="button" className="secondary-button" onClick={pauseBatch}><Pause size={16}/> Pause after this chapter</button>
        : <button type="button" className="primary-button" onClick={() => void runBatch()} disabled={loading || !eligibleBooks.length || Boolean(running.current)}>
            {phase === 'complete' ? <CheckCircle2 size={16}/> : phase === 'paused' ? <RefreshCw size={16}/> : <Play size={16}/>}
            {loading ? 'Checking manuscripts…' : phase === 'complete' ? 'Refresh manuscript status' : phase === 'paused' ? 'Resume batch' : 'Start completion batch'}
          </button>}
    </div>
    <div className="reading-batch-footnote"><Clock3 size={14}/> Chapters are generated in resumable sections using the Gemini Free Tier. A timeout leaves previously completed sections in a private checkpoint; resume continues from the first unfinished section. No paid fallback is used.</div>
  </section>
}
