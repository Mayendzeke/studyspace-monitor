import { useState } from 'react'
import { FileUp, ShieldCheck } from 'lucide-react'
import { supabase } from '../lib/supabase'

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
type ImportChapter = {
  chapter_number: number
  title: string
  body: string
  glossary: Array<{ term: string; definition: string; example?: string }>
  questions: ImportQuestion[]
}
type ImportBook = { slug: string; chapters: ImportChapter[] }
type ImportManifest = { format: 'studyspace-reading-room-v1'; books: ImportBook[] }

const countWords = (value: string) => value.trim() ? value.trim().split(/\s+/).length : 0
const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

function validateManifest(value: unknown): { manifest?: ImportManifest; errors: string[] } {
  const errors: string[] = []
  if (!isObject(value) || value.format !== 'studyspace-reading-room-v1' || !Array.isArray(value.books)) {
    return { errors: ['The file must use format "studyspace-reading-room-v1" and contain a books array.'] }
  }
  const manifest = value as unknown as ImportManifest
  const seenSlugs = new Set<string>()
  for (const book of manifest.books) {
    if (!book || typeof book.slug !== 'string' || !Array.isArray(book.chapters)) {
      errors.push('Each book needs a slug and chapters array.')
      continue
    }
    if (seenSlugs.has(book.slug)) errors.push(book.slug + ': duplicate book slug.')
    seenSlugs.add(book.slug)
    if (book.chapters.length < 10) errors.push(book.slug + ': at least 10 chapters are required.')
    let totalWords = 0
    const chapterNumbers = new Set<number>()
    for (const chapter of book.chapters) {
      if (!isObject(chapter)) { errors.push(book.slug + ': invalid chapter entry.'); continue }
      const label = book.slug + ' chapter ' + chapter.chapter_number
      if (!Number.isInteger(chapter.chapter_number) || chapter.chapter_number < 1 || chapterNumbers.has(chapter.chapter_number)) errors.push(label + ': chapter numbers must be unique positive integers.')
      chapterNumbers.add(chapter.chapter_number)
      if (typeof chapter.title !== 'string' || !chapter.title.trim() || typeof chapter.body !== 'string') { errors.push(label + ': title and body are required.'); continue }
      const words = countWords(chapter.body)
      totalWords += words
      if (words < 3000) errors.push(label + ': only ' + words + ' story words; minimum is 3,000.')
      if (words > 5000) errors.push(label + ': ' + words + ' story words; generation target maximum is 5,000.');
      if (!Array.isArray(chapter.glossary) || chapter.glossary.length < 5 || chapter.glossary.some(item => !isObject(item) || typeof item.term !== 'string' || !item.term.trim() || typeof item.definition !== 'string' || !item.definition.trim())) errors.push(label + ': at least five complete glossary entries are required.')
      if (!Array.isArray(chapter.questions) || chapter.questions.length !== 6) { errors.push(label + ': exactly six questions are required for the publication gate.'); continue }
      const sortOrders = new Set<number>()
      for (const question of chapter.questions) {
        if (!isObject(question)) { errors.push(label + ': invalid question entry.'); continue }
        if (typeof question.prompt !== 'string' || !question.prompt.trim() || !Number.isInteger(question.sort_order) || question.sort_order < 0 || sortOrders.has(question.sort_order)) errors.push(label + ': questions need prompts and unique non-negative sort_order values.')
        sortOrders.add(question.sort_order)
        if (question.answer_key === undefined || question.answer_key === null) errors.push(label + ': question "' + (question.prompt || 'untitled') + '" has no private answer_key.')
        if (!['multiple_choice','short_answer','true_false','fill_blank','matching'].includes(question.question_type)) errors.push(label + ': unsupported question type.')
        if (!['easy','medium','hard'].includes(question.difficulty)) errors.push(label + ': unsupported question difficulty.')
        if (question.language !== undefined && !['English','siSwati'].includes(question.language)) errors.push(label + ': unsupported question language.')
        if (!['literal','inferential','vocabulary','critical_thinking','grammar','sequence'].includes(question.skill)) errors.push(label + ': unsupported question skill.')
        if (question.question_type === 'multiple_choice' && (!Array.isArray(question.options) || question.options.length < 2)) errors.push(label + ': multiple-choice question needs at least two options.')
        if (question.accepted_answers !== undefined && !Array.isArray(question.accepted_answers)) errors.push(label + ': accepted_answers must be an array.')
      }
    }
    if (totalWords < 30000) errors.push(book.slug + ': ' + totalWords + ' story words; minimum is 30,000.')
  }
  if (!manifest.books.length) errors.push('Add at least one book to the manifest.')
  return errors.length ? { errors } : { manifest, errors }
}

export default function ReadingRoomBulkImporter() {
  const [manifest, setManifest] = useState<ImportManifest | null>(null)
  const [fileName, setFileName] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [notice, setNotice] = useState('')

  async function inspectFile(file?: File) {
    setManifest(null); setErrors([]); setNotice(''); setProgress('')
    if (!file) return
    setFileName(file.name)
    try {
      const parsed: unknown = JSON.parse(await file.text())
      const checked = validateManifest(parsed)
      setManifest(checked.manifest || null)
      setErrors(checked.errors)
    } catch {
      setErrors(['The selected file is not valid JSON.'])
    }
  }

  async function importManifest() {
    if (!supabase || !manifest || busy) return
    setBusy(true); setErrors([]); setNotice('')
    let savedChapters = 0
    let savedQuestions = 0
    try {
      const bookRows = new Map<string, { id: string; status: string }>()
      // Resolve every target and verify its draft state before writing any chapter or question.
      for (const book of manifest.books) {
        setProgress('Checking catalogue record: ' + book.slug)
        const { data: bookRow, error: bookError } = await supabase.from('studyspace_books').select('id,status').eq('slug', book.slug).single()
        if (bookError || !bookRow) throw new Error(book.slug + ': catalogue record not found. Create the book record first. ' + (bookError?.message || ''))
        if (bookRow.status !== 'draft') throw new Error(book.slug + ': book must be in draft before import.')
        bookRows.set(book.slug, bookRow)
      }
      for (const book of manifest.books) {
        const bookRow = bookRows.get(book.slug)
        if (!bookRow) throw new Error(book.slug + ': preflight catalogue record was not found.')
        for (const chapter of book.chapters) {
          setProgress(book.slug + ' · chapter ' + chapter.chapter_number + ' of ' + book.chapters.length)
          const { data: chapterRow, error: chapterError } = await supabase.from('studyspace_book_chapters').upsert({
            book_id: bookRow.id, chapter_number: chapter.chapter_number, title: chapter.title.trim(),
            body: chapter.body.trim(), word_count: countWords(chapter.body), glossary: chapter.glossary,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'book_id,chapter_number' }).select('id').single()
          if (chapterError || !chapterRow) throw new Error(book.slug + ' chapter ' + chapter.chapter_number + ': ' + (chapterError?.message || 'chapter save failed'))
          savedChapters++
          for (const question of chapter.questions) {
            const { data: questionRow, error: questionError } = await supabase.from('studyspace_book_chapter_questions').upsert({
              chapter_id: chapterRow.id, question_type: question.question_type, prompt: question.prompt.trim(),
              options: question.options || [], language: question.language || 'English', skill: question.skill,
              difficulty: question.difficulty, sort_order: question.sort_order, status: 'draft', updated_at: new Date().toISOString(),
            }, { onConflict: 'chapter_id,sort_order' }).select('id').single()
            if (questionError || !questionRow) throw new Error(book.slug + ' chapter ' + chapter.chapter_number + ': ' + (questionError?.message || 'question save failed'))
            const { error: keyError } = await supabase.rpc('save_studyspace_book_question_answer_key', {
              p_question_id: questionRow.id, p_answer_key: question.answer_key,
              p_accepted_answers: question.accepted_answers || [], p_explanation: question.explanation || '',
            })
            if (keyError) throw new Error(book.slug + ' chapter ' + chapter.chapter_number + ': private answer-key save failed: ' + keyError.message)
            const { error: publishError } = await supabase.from('studyspace_book_chapter_questions')
              .update({ status: 'published', updated_at: new Date().toISOString() }).eq('id', questionRow.id)
            if (publishError) throw new Error(book.slug + ' chapter ' + chapter.chapter_number + ': question publication failed: ' + publishError.message)
            savedQuestions++
          }
        }
      }
      setNotice('Import completed: ' + savedChapters + ' chapters and ' + savedQuestions + ' questions with private answer keys. Books remain drafts for editorial review and publication approval.')
      setManifest(null); setFileName('')
    } catch (error) {
      setErrors([error instanceof Error ? error.message : 'Import failed. Retry after checking the error.'])
      setNotice('Partial progress: ' + savedChapters + ' chapter saves and ' + savedQuestions + ' question/key saves. The book remains a draft. Re-importing the same manifest is safe and updates matching chapter and question records.')
    } finally {
      setBusy(false); setProgress('')
    }
  }

  return <section className="panel" aria-labelledby="reading-room-import-title">
    <div className="panel-heading"><div><h2 id="reading-room-import-title">Bulk manuscript import</h2><p>Load validated chapter sets, glossaries, learner questions and private answer keys into existing draft books.</p></div><FileUp size={19}/></div>
    <div className="page-subtitle">Upload a JSON manifest using the Study Space Reading Room v1 format. Validation runs before any database write. Imports use the signed-in administrator session and the private answer-key RPC; no service-role key or public answer-key field is used.</div>
    <label className="studio-field">Manifest file<input type="file" accept="application/json,.json" disabled={busy} onChange={event=>void inspectFile(event.target.files?.[0])}/></label>
    {fileName && <p className="draft-empty">Selected: {fileName}</p>}
    {manifest && <p className="inline-message" role="status">{manifest.books.length} book(s) · {manifest.books.reduce((sum, book)=>sum+book.chapters.length,0)} chapters · {manifest.books.reduce((sum,book)=>sum+book.chapters.reduce((n,ch)=>n+ch.questions.length,0),0)} questions. All structural checks passed.</p>}
    {errors.length > 0 && <div className="inline-message error-message" role="alert"><strong>Import blocked</strong><ul>{errors.slice(0,12).map((error,index)=><li key={index}>{error}</li>)}</ul>{errors.length>12&&<p>{errors.length-12} additional validation/error message(s).</p>}</div>}
    {progress && <p className="draft-empty" role="status">{progress}</p>}
    {notice && <p className="inline-message" role="status">{notice}</p>}
    <div className="studio-actions"><button type="button" className="primary-button" onClick={()=>void importManifest()} disabled={!manifest||busy||errors.length>0}><FileUp size={15}/>{busy?'Importing…':'Import validated manifest'}</button></div>
    <p className="draft-empty"><ShieldCheck size={14}/> This process never changes a book from draft to approved or published. Editorial and legal release checks remain separate.</p>
  </section>
}
