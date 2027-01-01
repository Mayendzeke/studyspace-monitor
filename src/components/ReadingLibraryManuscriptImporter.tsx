import { useMemo, useState } from 'react'
import { BookOpenCheck, FileText, FileUp, ShieldCheck } from 'lucide-react'
import { supabase } from '../lib/supabase'
import './reading-library-manuscript-importer.css'

type BookOption = { id: string; slug: string; title: string; status: string }
type GlossaryEntry = { term: string; definition: string; example?: string }
type ImportQuestion = {
  question_type: 'multiple_choice' | 'short_answer' | 'true_false' | 'fill_blank' | 'matching'
  prompt: string
  options?: unknown[]
  language?: 'English' | 'siSwati'
  skill: 'literal' | 'inferential' | 'vocabulary' | 'critical_thinking' | 'grammar' | 'sequence'
  difficulty: 'easy' | 'medium' | 'hard'
  sort_order: number
  answer_key: unknown
  accepted_answers?: unknown[]
  explanation?: string
}
type ImportChapter = { chapter_number: number; title: string; body: string; glossary: GlossaryEntry[]; questions?: ImportQuestion[] }
type ParsedSource = { chapters: ImportChapter[]; kind: 'document' | 'structured'; note?: string }
type Props = { books: BookOption[]; activeBookId: string; onImported: (bookId: string) => void }

const MAX_FILE_SIZE = 50 * 1024 * 1024
const countWords = (value: string) => value.trim() ? value.trim().split(/\s+/).filter(Boolean).length : 0
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const QUESTION_TYPES = ['multiple_choice', 'short_answer', 'true_false', 'fill_blank', 'matching']
const QUESTION_SKILLS = ['literal', 'inferential', 'vocabulary', 'critical_thinking', 'grammar', 'sequence']

function splitManuscript(text: string): ImportChapter[] {
  const normalised = text.replace(/\r\n?/g, '\n').replace(/\u0000/g, '').trim()
  if (!normalised) return []
  const headingPattern = /^\s{0,3}(?:#{1,3}\s*)?(?:chapter|chap\.?)\s+(?:\d+|[ivxlcdm]+|[a-z]+)\s*(?:[:.\-–—]\s*)?(.*?)\s*$/i
  const chapters: ImportChapter[] = []
  let currentTitle = ''
  let currentBody: string[] = []
  let foundHeading = false
  const flush = () => {
    const body = currentBody.join('\n').trim()
    if (body) chapters.push({ chapter_number: chapters.length + 1, title: currentTitle || 'Chapter ' + (chapters.length + 1), body, glossary: [] })
    currentBody = []
  }
  for (const line of normalised.split('\n')) {
    const heading = line.match(headingPattern)
    if (heading) {
      if (foundHeading) flush()
      foundHeading = true
      currentTitle = heading[1]?.trim() || 'Chapter ' + (chapters.length + 1)
    } else if (foundHeading) currentBody.push(line)
  }
  if (foundHeading) flush()
  if (!foundHeading) chapters.push({ chapter_number: 1, title: 'Chapter 1', body: normalised, glossary: [] })
  return chapters
}

function normaliseQuestions(value: unknown, chapterLabel: string): ImportQuestion[] {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw new Error(chapterLabel + ': questions must be an array.')
  const seenSortOrders = new Set<number>()
  return value.map((raw, index) => {
    if (!isRecord(raw)) throw new Error(chapterLabel + ': question ' + (index + 1) + ' is invalid.')
    const questionType = String(raw.question_type || '')
    const skill = String(raw.skill || '')
    const difficulty = String(raw.difficulty || '')
    if (!QUESTION_TYPES.includes(questionType)) throw new Error(chapterLabel + ': unsupported question type on question ' + (index + 1) + '.')
    if (!QUESTION_SKILLS.includes(skill)) throw new Error(chapterLabel + ': unsupported question skill on question ' + (index + 1) + '.')
    if (!['easy', 'medium', 'hard'].includes(difficulty)) throw new Error(chapterLabel + ': unsupported difficulty on question ' + (index + 1) + '.')
    if (typeof raw.prompt !== 'string' || !raw.prompt.trim()) throw new Error(chapterLabel + ': question ' + (index + 1) + ' needs a prompt.')
    if (raw.answer_key === undefined || raw.answer_key === null || raw.answer_key === '') throw new Error(chapterLabel + ': question ' + (index + 1) + ' needs a private answer key.')
    const options = Array.isArray(raw.options) ? raw.options : []
    if (questionType === 'multiple_choice' && options.length < 2) throw new Error(chapterLabel + ': multiple-choice question ' + (index + 1) + ' needs at least two options.')
    if (raw.language !== undefined && !['English', 'siSwati'].includes(String(raw.language))) throw new Error(chapterLabel + ': unsupported question language.')
    const sortOrder = Number.isInteger(raw.sort_order) ? Number(raw.sort_order) : index + 1
    if (sortOrder < 0 || seenSortOrders.has(sortOrder)) throw new Error(chapterLabel + ': question sort_order values must be unique non-negative integers.')
    seenSortOrders.add(sortOrder)
    return {
      question_type: questionType as ImportQuestion['question_type'],
      prompt: raw.prompt.trim(),
      options,
      language: (raw.language === 'siSwati' ? 'siSwati' : 'English') as ImportQuestion['language'],
      skill: skill as ImportQuestion['skill'],
      difficulty: difficulty as ImportQuestion['difficulty'],
      sort_order: sortOrder,
      answer_key: raw.answer_key,
      accepted_answers: Array.isArray(raw.accepted_answers) ? raw.accepted_answers : [],
      explanation: typeof raw.explanation === 'string' ? raw.explanation : '',
    }
  })
}

function normaliseChapters(value: unknown): ImportChapter[] {
  if (!Array.isArray(value) || !value.length) throw new Error('The structured package must contain at least one chapter.')
  const seen = new Set<number>()
  return value.map((raw, index) => {
    if (!isRecord(raw)) throw new Error('Chapter ' + (index + 1) + ' is not a valid object.')
    const number = Number(raw.chapter_number ?? index + 1)
    if (!Number.isInteger(number) || number < 1 || seen.has(number)) throw new Error('Chapter numbers must be unique positive integers.')
    seen.add(number)
    if (typeof raw.title !== 'string' || !raw.title.trim() || typeof raw.body !== 'string' || !raw.body.trim()) throw new Error('Chapter ' + number + ' needs a title and manuscript text.')
    const glossary = Array.isArray(raw.glossary) ? raw.glossary.map((entry, entryIndex) => {
      if (!isRecord(entry) || typeof entry.term !== 'string' || !entry.term.trim() || typeof entry.definition !== 'string' || !entry.definition.trim()) {
        throw new Error('Chapter ' + number + ' glossary entry ' + (entryIndex + 1) + ' needs a term and definition.')
      }
      return { term: entry.term.trim(), definition: entry.definition.trim(), ...(typeof entry.example === 'string' ? { example: entry.example } : {}) }
    }) : []
    return { chapter_number: number, title: raw.title.trim(), body: raw.body.trim(), glossary, questions: normaliseQuestions(raw.questions, 'Chapter ' + number) }
  }).sort((a, b) => a.chapter_number - b.chapter_number)
}

function parseStructuredPackage(value: unknown, targetSlug: string): ParsedSource {
  if (!isRecord(value)) throw new Error('The JSON file must contain a structured Study Space book package.')
  if (value.format === 'studyspace-reading-room-v1') {
    if (!Array.isArray(value.books)) throw new Error('The Reading Room package is missing its books array.')
    const book = value.books.find(entry => isRecord(entry) && entry.slug === targetSlug)
    if (!isRecord(book)) throw new Error('This package does not contain the selected book slug: ' + targetSlug + '.')
    const chapters = normaliseChapters(book.chapters)
    if (chapters.length < 10) throw new Error('The Reading Room v1 package needs at least 10 chapters.')
    for (const chapter of chapters) {
      if (countWords(chapter.body) < 3000 || countWords(chapter.body) > 5000) throw new Error('Reading Room v1 chapter ' + chapter.chapter_number + ' must contain 3,000–5,000 words.')
      if (chapter.glossary.length < 5) throw new Error('Reading Room v1 chapter ' + chapter.chapter_number + ' needs at least five glossary entries.')
      if ((chapter.questions || []).length !== 6) throw new Error('Reading Room v1 chapter ' + chapter.chapter_number + ' needs exactly six comprehension questions.')
    }
    return { chapters, kind: 'structured', note: 'Reading Room v1 package validated with its chapter, glossary and question requirements.' }
  }
  if (value.format === 'studyspace-book-package-v1') {
    const book = isRecord(value.book) ? value.book : null
    if (book?.slug && book.slug !== targetSlug) throw new Error('The package slug does not match the selected book record.')
    return {
      chapters: normaliseChapters(value.chapters),
      kind: 'structured',
      note: 'Structured book package. Included glossaries and comprehension questions will be imported; missing activities can be added in the editor.',
    }
  }
  throw new Error('Unsupported package format. Use studyspace-book-package-v1 or studyspace-reading-room-v1.')
}

async function extractPdf(file: File): Promise<string> {
  const { pdfjs } = await import('../lib/pdfjsRuntime')
  const document = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  const pages: string[] = []
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
    const page = await document.getPage(pageNumber)
    const content = await page.getTextContent()
    const items = content.items as Array<{ str?: string; hasEOL?: boolean }>
    pages.push(items.map(item => (item.str || '') + (item.hasEOL ? '\n' : ' ')).join('').trim())
  }
  return pages.join('\n\n')
}

async function extractDocx(file: File): Promise<string> {
  const mammothModule = await import('mammoth')
  const mammothApi = mammothModule as unknown as {
    default?: { extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }> }
    extractRawText?: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>
  }
  const extractRawText = mammothApi.extractRawText || mammothApi.default?.extractRawText
  if (!extractRawText) throw new Error('The Word document reader could not be loaded.')
  const result = await extractRawText({ arrayBuffer: await file.arrayBuffer() })
  return result.value || ''
}

async function extractZip(file: File): Promise<{ text?: string; structured?: unknown }> {
  type ZipEntry = { name: string; dir: boolean; async: (type: 'text') => Promise<string> }
  type ZipArchive = { files: Record<string, ZipEntry> }
  type ZipApi = { loadAsync: (input: Blob) => Promise<ZipArchive> }
  const imported = await import('jszip') as unknown as { default?: ZipApi; loadAsync?: ZipApi['loadAsync'] }
  const zipApi = imported.default || (imported.loadAsync ? imported as ZipApi : null)
  if (!zipApi) throw new Error('The ZIP book-package reader could not be loaded.')
  const zip = await zipApi.loadAsync(file)
  const entries = Object.values(zip.files).filter(entry => !entry.dir).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  const jsonEntry = entries.find(entry => /(^|\/)(manifest|book)\.json$/i.test(entry.name)) || entries.find(entry => entry.name.toLowerCase().endsWith('.json'))
  if (jsonEntry) return { structured: JSON.parse(await jsonEntry.async('text')) }
  const textEntries = entries.filter(entry => /\.(txt|md|markdown)$/i.test(entry.name))
  if (!textEntries.length) throw new Error('The ZIP package needs book.json/manifest.json or TXT/Markdown chapter files.')
  const parts: string[] = []
  for (const entry of textEntries) {
    const chapterText = await entry.async('text')
    const name = entry.name.split('/').pop()?.replace(/\.(txt|md|markdown)$/i, '') || 'Chapter'
    parts.push(/^chapter\b/i.test(name) ? '# ' + name + '\n' + chapterText : chapterText)
  }
  return { text: parts.join('\n\n') }
}

async function extractFile(file: File, targetSlug: string): Promise<ParsedSource> {
  if (file.size > MAX_FILE_SIZE) throw new Error('The selected file is larger than the 50 MB import limit.')
  const extension = file.name.split('.').pop()?.toLowerCase() || ''
  if (extension === 'json') return parseStructuredPackage(JSON.parse(await file.text()), targetSlug)
  if (extension === 'zip') {
    const archive = await extractZip(file)
    if (archive.structured) return parseStructuredPackage(archive.structured, targetSlug)
    return { chapters: splitManuscript(archive.text || ''), kind: 'document', note: 'Text chapters were read from the ZIP package in filename order.' }
  }
  let text = ''
  if (extension === 'pdf') text = await extractPdf(file)
  else if (extension === 'docx') text = await extractDocx(file)
  else if (['txt', 'md', 'markdown'].includes(extension)) text = await file.text()
  else throw new Error('Choose a PDF, Word (.docx), TXT, Markdown, JSON or ZIP file.')
  const chapters = splitManuscript(text)
  if (!chapters.length) throw new Error('No readable manuscript text was found in this file.')
  const note = chapters.length === 1
    ? 'No Chapter headings were detected. The complete file is placed in Chapter 1; add chapter headings before publication.'
    : chapters.length + ' chapters detected from Chapter headings.'
  return { chapters, kind: 'document', note }
}

function safeFileName(value: string): string {
  return value.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(-100) || 'manuscript'
}

export default function ReadingLibraryManuscriptImporter({ books, activeBookId, onImported }: Props) {
  const draftBooks = useMemo(() => books.filter(book => book.status === 'draft'), [books])
  const [targetBookId, setTargetBookId] = useState(activeBookId)
  const [file, setFile] = useState<File | null>(null)
  const [pastedText, setPastedText] = useState('')
  const [parsed, setParsed] = useState<ParsedSource | null>(null)
  const [conflicts, setConflicts] = useState<number[]>([])
  const [replaceExisting, setReplaceExisting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const targetBook = draftBooks.find(book => book.id === targetBookId) || null
  const totalWords = parsed?.chapters.reduce((sum, chapter) => sum + countWords(chapter.body), 0) || 0
  const shortChapters = parsed?.chapters.filter(chapter => countWords(chapter.body) < 3000).length || 0
  const questionsCount = parsed?.chapters.reduce((sum, chapter) => sum + (chapter.questions?.length || 0), 0) || 0

  function resetPreview() {
    setParsed(null); setConflicts([]); setReplaceExisting(false); setError(''); setNotice(''); setProgress('')
  }

  async function inspectSource() {
    if (!supabase) { setError('Supabase is not configured.'); return }
    if (!targetBook) { setError('Create and save a book record first, then select it here.'); return }
    setBusy(true); resetPreview(); setError('')
    try {
      const source = file
        ? await extractFile(file, targetBook.slug)
        : { chapters: splitManuscript(pastedText), kind: 'document' as const, note: 'Pasted manuscript text. Chapter headings are used to separate chapters.' }
      if (!source.chapters.length) throw new Error('No chapter text was found. Check the file and try again.')
      const numbers = new Set<number>()
      for (const chapter of source.chapters) {
        if (numbers.has(chapter.chapter_number)) throw new Error('Duplicate chapter number: ' + chapter.chapter_number + '.')
        numbers.add(chapter.chapter_number)
        if (!chapter.title.trim() || !chapter.body.trim()) throw new Error('Every imported chapter needs a title and body.')
      }
      const { data: existing, error: existingError } = await supabase.from('studyspace_book_chapters').select('chapter_number').eq('book_id', targetBook.id)
      if (existingError) throw new Error(existingError.message)
      const existingNumbers = new Set((existing || []).map(row => Number(row.chapter_number)))
      setConflicts(source.chapters.map(chapter => chapter.chapter_number).filter(number => existingNumbers.has(number)))
      setParsed(source)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The manuscript could not be read.')
    } finally { setBusy(false) }
  }

  async function importChapters() {
    if (!supabase || !targetBook || !parsed || busy) return
    if (conflicts.length && !replaceExisting) {
      setError('This book already has chapter number(s) ' + conflicts.join(', ') + '. Enable replacement or choose another book.')
      return
    }
    setBusy(true); setError(''); setNotice('')
    let savedChapters = 0
    let savedQuestions = 0
    let uploadedPath = ''
    let sourceRecordSaved = false
    let previousPath: string | null = null
    try {
      const { data: freshBook, error: freshBookError } = await supabase.from('studyspace_books')
        .select('id,slug,status').eq('id', targetBook.id).single()
      if (freshBookError || !freshBook) throw new Error(freshBookError?.message || 'The selected book could not be loaded.')
      if (freshBook.status !== 'draft') throw new Error('Only draft books can receive an imported manuscript. Return the book to draft before importing.')
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError || !authData.user) throw new Error('Your administrator session has expired. Sign in again before importing.')

      let sourceFile = file
      if (!sourceFile && pastedText.trim()) sourceFile = new File([pastedText], safeFileName(targetBook.slug) + '.md', { type: 'text/markdown' })
      if (!sourceFile) throw new Error('Select a manuscript file or paste the completed manuscript text.')
      if (sourceFile.size > MAX_FILE_SIZE) throw new Error('The selected manuscript is larger than the 50 MB import limit.')

      const { data: previousSource, error: previousSourceError } = await supabase.from('studyspace_book_source_files')
        .select('source_storage_path').eq('book_id', targetBook.id).maybeSingle()
      if (previousSourceError) throw new Error('The existing source-file record could not be checked: ' + previousSourceError.message)
      previousPath = typeof previousSource?.source_storage_path === 'string' ? previousSource.source_storage_path : null

      setProgress('Saving the original manuscript securely…')
      const extension = sourceFile.name.split('.').pop()?.toLowerCase() || 'md'
      const storagePath = authData.user.id + '/resources/reading-library/' + safeFileName(targetBook.slug) + '/' + Date.now() + '-' + safeFileName(sourceFile.name)
      const { error: uploadError } = await supabase.storage.from('studyspace-resources').upload(storagePath, sourceFile, {
        upsert: false,
        contentType: sourceFile.type || (extension === 'md' ? 'text/markdown' : 'application/octet-stream'),
      })
      if (uploadError) throw new Error('The source file could not be stored securely: ' + uploadError.message)
      uploadedPath = storagePath

      const { error: sourceUpdateError } = await supabase.from('studyspace_book_source_files').upsert({
        book_id: targetBook.id,
        source_storage_path: storagePath,
        source_file_name: sourceFile.name,
        source_mime_type: sourceFile.type || 'application/octet-stream',
        source_file_size: sourceFile.size,
        source_uploaded_at: new Date().toISOString(),
        source_uploaded_by: authData.user.id,
      }, { onConflict: 'book_id' })
      if (sourceUpdateError) throw new Error('The original file was uploaded but its private source record could not be updated: ' + sourceUpdateError.message)
      sourceRecordSaved = true

      const { data: existingRows, error: rowsError } = await supabase.from('studyspace_book_chapters')
        .select('chapter_number,version').eq('book_id', targetBook.id)
      if (rowsError) throw new Error(rowsError.message)
      const currentChapterNumbers = new Set((existingRows || []).map(row => Number(row.chapter_number)))
      const conflictsSincePreview = parsed.chapters.map(chapter => chapter.chapter_number).filter(number => currentChapterNumbers.has(number))
      if (conflictsSincePreview.length && !replaceExisting) {
        throw new Error('The book changed after preview. Chapter number(s) ' + conflictsSincePreview.join(', ') + ' now exist. Preview again and explicitly confirm replacement.')
      }
      const versions = new Map((existingRows || []).map(row => [Number(row.chapter_number), Number(row.version || 1)]))
      for (const chapter of parsed.chapters) {
        setProgress('Importing chapter ' + chapter.chapter_number + ' of ' + parsed.chapters.length + '…')
        const { data: chapterRow, error: chapterError } = await supabase.from('studyspace_book_chapters').upsert({
          book_id: targetBook.id,
          chapter_number: chapter.chapter_number,
          title: chapter.title.trim(),
          body: chapter.body.trim(),
          word_count: countWords(chapter.body),
          glossary: chapter.glossary || [],
          version: (versions.get(chapter.chapter_number) || 0) + 1,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'book_id,chapter_number' }).select('id').single()
        if (chapterError || !chapterRow) throw new Error('Chapter ' + chapter.chapter_number + ' could not be saved: ' + (chapterError?.message || 'No chapter record returned.'))
        savedChapters++
        for (const question of chapter.questions || []) {
          const { data: questionRow, error: questionError } = await supabase.from('studyspace_book_chapter_questions').upsert({
            chapter_id: chapterRow.id,
            question_type: question.question_type,
            prompt: question.prompt,
            options: question.options || [],
            language: question.language || 'English',
            skill: question.skill,
            difficulty: question.difficulty,
            sort_order: question.sort_order,
            status: 'draft',
            updated_at: new Date().toISOString(),
          }, { onConflict: 'chapter_id,sort_order' }).select('id').single()
          if (questionError || !questionRow) throw new Error('A question for chapter ' + chapter.chapter_number + ' could not be saved: ' + (questionError?.message || 'No question record returned.'))
          const { error: answerKeyError } = await supabase.rpc('save_studyspace_book_question_answer_key', {
            p_question_id: questionRow.id,
            p_answer_key: question.answer_key,
            p_accepted_answers: question.accepted_answers || [],
            p_explanation: question.explanation || '',
          })
          if (answerKeyError) throw new Error('A private answer key could not be saved: ' + answerKeyError.message)
          const { error: questionPublishError } = await supabase.from('studyspace_book_chapter_questions')
            .update({ status: 'published', updated_at: new Date().toISOString() }).eq('id', questionRow.id)
          if (questionPublishError) throw new Error('A comprehension question could not be activated: ' + questionPublishError.message)
          savedQuestions++
        }
      }

      const { data: savedRows, error: savedRowsError } = await supabase.from('studyspace_book_chapters')
        .select('word_count').eq('book_id', targetBook.id)
      if (savedRowsError) throw new Error(savedRowsError.message)
      const allWords = (savedRows || []).reduce((sum, row) => sum + Number(row.word_count || 0), 0)
      const { error: minutesError } = await supabase.from('studyspace_books').update({
        estimated_read_minutes: Math.max(1, Math.ceil(allWords / 200)),
        updated_at: new Date().toISOString(),
      }).eq('id', targetBook.id)
      if (minutesError) throw new Error('The chapters were saved, but the reading-time estimate could not be updated: ' + minutesError.message)

      if (previousPath && previousPath !== uploadedPath) await supabase.storage.from('studyspace-resources').remove([previousPath])
      setNotice('Import complete: ' + savedChapters + ' chapter(s), ' + savedQuestions + ' question(s), and the original source file saved privately. The book remains a draft for editorial review.')
      setFile(null); setPastedText(''); setParsed(null); setConflicts([]); setReplaceExisting(false)
      onImported(targetBook.id)
    } catch (reason) {
      if (uploadedPath && !sourceRecordSaved) await supabase.storage.from('studyspace-resources').remove([uploadedPath])
      setError(reason instanceof Error ? reason.message : 'The manuscript import failed.')
      if (savedChapters) setNotice('Partial progress: ' + savedChapters + ' chapter(s) and ' + savedQuestions + ' question(s) saved. The book remains a draft. Re-import the same source to resume safely.')
    } finally { setBusy(false); setProgress('') }
  }

  return <section className="panel manuscript-import-panel" aria-labelledby="manuscript-import-title">
    <div className="manuscript-import-header">
      <div>
        <span className="manuscript-import-eyebrow"><BookOpenCheck size={14}/> READING LIBRARY · IMPORT</span>
        <h2 id="manuscript-import-title">Bring in a finished book</h2>
        <p>Write books outside Study Space, then import the completed manuscript. No Gemini or Gemma generation is used here.</p>
      </div>
      <div className="manuscript-import-mark"><FileUp size={22}/></div>
    </div>
    <div className="manuscript-import-options">
      <div className="manuscript-import-option">
        <strong><FileText size={16}/> Upload a completed manuscript</strong>
        <p>PDF, Word (.docx), TXT, Markdown, JSON or ZIP book package. Text is extracted locally in your browser; the original is retained in private Study Space storage.</p>
        <label className="manuscript-file-picker">Choose manuscript<input type="file" accept=".pdf,.docx,.txt,.md,.markdown,.json,.zip,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,application/json,application/zip" disabled={busy} onChange={event=>{setFile(event.target.files?.[0] || null);event.target.value='';setPastedText('');resetPreview()}}/></label>
        {file && <div className="manuscript-selected-file"><span>{file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</span><button type="button" className="manuscript-file-clear" disabled={busy} onClick={()=>{setFile(null);resetPreview()}}>Remove file</button></div>}
      </div>
      <div className="manuscript-import-or"><span>OR</span></div>
      <div className="manuscript-import-option">
        <strong><FileText size={16}/> Paste a completed manuscript</strong>
        <p>Paste the book text written with ChatGPT. Use clear headings such as “Chapter 1: Title” so chapters can be separated automatically.</p>
        <textarea value={pastedText} disabled={busy || Boolean(file)} onChange={event=>{setPastedText(event.target.value);resetPreview()}} rows={7} placeholder="Paste the complete manuscript here…"/>
      </div>
    </div>
    <div className="manuscript-import-controls">
      <label>Save into draft book
        <select value={targetBookId} disabled={busy} onChange={event=>{setTargetBookId(event.target.value);resetPreview()}}>
          <option value="">Select a draft book</option>
          {draftBooks.map(book=><option key={book.id} value={book.id}>{book.title} · {book.slug}</option>)}
        </select>
      </label>
      <button type="button" className="primary-button" onClick={()=>void inspectSource()} disabled={busy || !targetBook || (!file && !pastedText.trim())}><FileText size={15}/>{busy?'Reading source…':'Read and preview'}</button>
    </div>
    {parsed && <div className="manuscript-preview" aria-live="polite">
      <div className="manuscript-preview-heading"><strong>Import preview</strong><span>{parsed.chapters.length} chapters · {totalWords.toLocaleString()} words · {questionsCount} questions</span></div>
      <p>{parsed.note || (parsed.kind === 'structured' ? 'Structured package validated.' : 'Document text extracted successfully.')}</p>
      <div className="manuscript-chapter-list">
        {parsed.chapters.slice(0, 8).map(chapter=><div key={chapter.chapter_number}><span>Chapter {chapter.chapter_number}: {chapter.title}</span><small>{countWords(chapter.body).toLocaleString()} words · {(chapter.questions || []).length} questions</small></div>)}
        {parsed.chapters.length > 8 && <small>Plus {parsed.chapters.length - 8} more chapter(s).</small>}
      </div>
      {shortChapters > 0 && <p className="manuscript-import-warning">Publication check: {shortChapters} chapter(s) are below the 3,000-word minimum. You can import them now and edit before submitting for review.</p>}
      {conflicts.length > 0 && <label className="manuscript-replace-confirm"><input type="checkbox" checked={replaceExisting} onChange={event=>setReplaceExisting(event.target.checked)}/> Replace existing chapter(s): {conflicts.join(', ')}. Chapter versions will be incremented.</label>}
      <button type="button" className="primary-button" onClick={()=>void importChapters()} disabled={busy || (conflicts.length > 0 && !replaceExisting)}><FileUp size={15}/>{busy?'Importing…':'Import into selected book'}</button>
    </div>}
    {progress && <p className="manuscript-import-status" role="status">{progress}</p>}
    {error && <p className="inline-message error-message" role="alert">{error}</p>}
    {notice && <p className="inline-message" role="status">{notice}</p>}
    <p className="manuscript-import-footnote"><ShieldCheck size={15}/> Original files stay in the private studyspace-resources bucket. Only extracted chapter text and structured activities are added to Reading Library. Learner access remains blocked until the existing editorial and publication gates are satisfied.</p>
    {!draftBooks.length && <p className="manuscript-import-empty">Create and save a draft book record in the manuscript editor first. It will appear in this destination list.</p>}
  </section>
}
