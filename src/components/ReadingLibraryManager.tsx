import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Check, Eye, Plus, Save, Send, ShieldCheck, Sparkles } from 'lucide-react'
import { supabase } from '../lib/supabase'
import BookChapterQuestionsManager from './BookChapterQuestionsManager'

type BookStatus = 'draft' | 'in_review' | 'approved' | 'published' | 'archived'
type GlossaryItem = { term: string; definition: string; example: string; translation: string }
type Chapter = { id?: string; book_id: string; chapter_number: number; title: string; body: string; word_count: number; version?: number; glossary?: GlossaryItem[] }
type Revision = { id:number; version:number; created_at:string; snapshot:{book?:{title?:string;status?:string};chapters?:Array<{chapter_number:number;title:string;word_count:number}>} }
type Book = {
  id: string; slug: string; title: string; author: string; language: 'English' | 'siSwati'; genre: string
  education_level: string; audience_levels: string[]; audience_grades: string[]; age_min: number; age_max: number
  reading_length: 'short' | 'medium' | 'long'; synopsis: string; learning_outcomes: string[]
  estimated_read_minutes: number; editorial_notes: string; language_review_status: 'not_required' | 'pending' | 'approved' | 'rejected'; language_reviewer_name: string | null; language_review_notes: string; status: BookStatus; version: number
  studyspace_book_chapters?: Chapter[]
}
type Draft = Omit<Book, 'id' | 'version' | 'status' | 'studyspace_book_chapters'> & { id?: string }
const blank = (): Draft => ({
  slug: '', title: '', author: 'Study Space Editorial', language: 'English', genre: 'Adventure',
  education_level: 'Primary', audience_levels: ['Primary'], audience_grades: [], age_min: 9, age_max: 120,
  reading_length: 'short', synopsis: '', learning_outcomes: [], estimated_read_minutes: 15, editorial_notes: '', language_review_status: 'not_required', language_reviewer_name: '', language_review_notes: '',
})
const slugify = (value: string) => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const splitLines = (value: string) => value.split('\n').map(x => x.trim()).filter(Boolean)
const countWords = (value: string) => value.trim() ? value.trim().split(/\s+/).length : 0
const formatGlossary = (items: GlossaryItem[] = []) => items.map(item => [item.term,item.definition,item.example,item.translation].join(' | ')).join('\n')
const parseGlossary = (value: string): GlossaryItem[] => value.split('\n').map(line => line.split('|').map(part => part.trim())).filter(parts => parts.some(Boolean)).map(parts => ({ term: parts[0] || '', definition: parts[1] || '', example: parts[2] || '', translation: parts[3] || '' }))

export default function ReadingLibraryManager() {
  const [books, setBooks] = useState<Book[]>([])
  const [draft, setDraft] = useState<Draft>(blank)
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [revisions, setRevisions] = useState<Revision[]>([])
  const [expandedRevision, setExpandedRevision] = useState<number | null>(null)
  const [activeId, setActiveId] = useState('')
  const [chapterTitle, setChapterTitle] = useState('')
  const [chapterBody, setChapterBody] = useState('')
  const [chapterNumber, setChapterNumber] = useState(1)
  const [chapterGlossary, setChapterGlossary] = useState('')
  const [selectedChapterId, setSelectedChapterId] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const activeBook = useMemo(() => books.find(book => book.id === activeId) || null, [books, activeId])

  async function loadBooks(preferredId?: string) {
    if (!supabase) { setError('Supabase is not configured.'); setLoading(false); return }
    setLoading(true); setError('')
    const { data, error: loadError } = await supabase.from('studyspace_books')
      .select('*, studyspace_book_chapters(id,book_id,chapter_number,title,body,word_count,version,glossary)')
      .order('updated_at', { ascending: false })
    if (loadError) setError(loadError.message)
    else {
      const rows = (data || []) as Book[]
      setBooks(rows)
      const chosen = preferredId || activeId
      const selected = rows.find(book => book.id === chosen) || rows[0]
      if (selected) selectBook(selected)
      else { setActiveId(''); setDraft(blank()); setChapters([]) }
    }
    setLoading(false)
  }

  async function loadRevisions(bookId:string) {
    if (!supabase) return
    const { data, error } = await supabase.from('studyspace_book_versions')
      .select('id,version,created_at,snapshot').eq('book_id',bookId).order('version',{ascending:false}).limit(30)
    if (!error) setRevisions((data || []) as Revision[])
  }

  function selectBook(book: Book) {
    setActiveId(book.id)
    void loadRevisions(book.id)
    const { id, status, version, studyspace_book_chapters, ...fields } = book
    setDraft(fields)
    const sorted = [...(studyspace_book_chapters || [])].sort((a,b) => a.chapter_number - b.chapter_number)
    setChapters(sorted)
    setChapterNumber(sorted.length ? Math.max(...sorted.map(chapter => chapter.chapter_number)) + 1 : 1)
    setChapterTitle('')
    setChapterBody('')
    setChapterGlossary('')
    setSelectedChapterId('')
  }

  function startNewChapter() {
    const nextNumber = chapters.length ? Math.max(...chapters.map(chapter => chapter.chapter_number)) + 1 : 1
    setChapterNumber(nextNumber)
    setChapterTitle('')
    setChapterBody('')
    setChapterGlossary('')
    setSelectedChapterId('')
    setError('')
    setNotice('')
  }

  useEffect(() => { void loadBooks() }, [])

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft(current => ({ ...current, [key]: value }))
  }

  async function saveBook() {
    if (!supabase || !draft.title.trim() || !draft.genre.trim() || !draft.education_level.trim()) {
      setError('Add a title, genre and education level before saving.'); return
    }
    setBusy(true); setError(''); setNotice('')
    const payload = { ...draft, slug: draft.slug.trim() || slugify(draft.title), version: (activeBook?.version || 0) + 1, updated_at: new Date().toISOString() }
    const result = activeId
      ? await supabase.from('studyspace_books').update(payload).eq('id', activeId).select('id').single()
      : await supabase.from('studyspace_books').insert(payload).select('id').single()
    if (result.error) setError(result.error.message)
    else { setNotice('Book details saved.'); await loadBooks(result.data.id) }
    setBusy(false)
  }

  async function saveChapter() {
    if (!supabase || !activeId) { setError('Save the book details first.'); return }
    if (!chapterTitle.trim() || !chapterBody.trim()) { setError('A chapter needs both a title and manuscript text.'); return }
    const glossary = parseGlossary(chapterGlossary)
    if (glossary.some(item => !item.term || !item.definition || !item.example || !item.translation)) {
      setError('Each glossary line needs: term | definition | example | translation.'); return
    }
    setBusy(true); setError(''); setNotice('')
    const existingChapter = chapters.find(chapter => chapter.chapter_number === chapterNumber)
    const payload = {
      book_id: activeId, chapter_number: chapterNumber, title: chapterTitle.trim(), body: chapterBody.trim(),
      word_count: countWords(chapterBody), version: (existingChapter?.version || 0) + 1, glossary, updated_at: new Date().toISOString(),
    }
    const result = await supabase.from('studyspace_book_chapters')
      .upsert(payload, { onConflict: 'book_id,chapter_number' }).select('id').single()
    if (result.error || !result.data) setError(result.error?.message || 'The chapter could not be saved.')
    else {
      await loadBooks(activeId)
      setSelectedChapterId(result.data.id)
      setChapterNumber(chapterNumber); setChapterTitle(payload.title); setChapterBody(payload.body); setChapterGlossary(formatGlossary(glossary))
      setNotice('Chapter and glossary saved as a draft.')
    }
    setBusy(false)
  }


  async function generateChapter() {
    if (!supabase || !activeId || !activeBook) { setError('Save the manuscript details before generating a chapter.'); return }
    if (activeBook.status !== 'draft') { setError('Return the manuscript to draft before generating new chapters.'); return }
    if (activeBook.synopsis.trim().length < 40 || activeBook.learning_outcomes.length < 2) {
      setError('Save a synopsis of at least 40 characters and at least two learning outcomes before generation.'); return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      const { data, error: generationError } = await supabase.functions.invoke('mia-monitor-assistant', {
        body: { action: 'prepare_story_chapter', bookId: activeId },
      })
      if (generationError) throw generationError
      if (!data?.success || !data?.chapter || !Array.isArray(data.questions)) throw new Error(data?.error || 'The story generator returned incomplete content.')
      const chapterNumberToSave = Number(data.chapterNumber)
      const chapter = data.chapter as { title: string; body: string; word_count: number; glossary: GlossaryItem[] }
      const { data: chapterRow, error: chapterError } = await supabase.from('studyspace_book_chapters').insert({
        book_id: activeId, chapter_number: chapterNumberToSave, title: chapter.title, body: chapter.body,
        word_count: chapter.word_count, version: 1, glossary: chapter.glossary,
      }).select('id').single()
      if (chapterError || !chapterRow) throw new Error(chapterError?.message || 'The generated chapter could not be saved.')
      try {
        for (const [index, question] of data.questions.entries()) {
          const { data: questionRow, error: questionError } = await supabase.from('studyspace_book_chapter_questions').insert({
            chapter_id: chapterRow.id, question_type: question.question_type, prompt: question.prompt,
            options: question.options || [], language: activeBook.language, skill: question.skill,
            difficulty: question.difficulty, sort_order: index + 1, status: 'draft',
          }).select('id').single()
          if (questionError || !questionRow) throw new Error(questionError?.message || 'A comprehension question could not be saved.')
          const { error: answerKeyError } = await supabase.rpc('save_studyspace_book_question_answer_key', {
            p_question_id: questionRow.id, p_answer_key: question.answer_key,
            p_accepted_answers: question.accepted_answers || [], p_explanation: question.explanation || '',
          })
          if (answerKeyError) throw new Error(answerKeyError.message)
        }
      } catch (questionSaveError) {
        await supabase.from('studyspace_book_chapters').delete().eq('id', chapterRow.id)
        throw questionSaveError
      }
      const chapterMinutes = Math.max(1, Math.ceil(chapter.word_count / 200))
      const { error: bookUpdateError } = await supabase.from('studyspace_books').update({
        estimated_read_minutes: activeBook.estimated_read_minutes + chapterMinutes,
        updated_at: new Date().toISOString(),
      }).eq('id', activeId)
      if (bookUpdateError) throw bookUpdateError
      await loadBooks(activeId)
      setSelectedChapterId(chapterRow.id); setChapterNumber(chapterNumberToSave)
      setChapterTitle(chapter.title); setChapterBody(chapter.body); setChapterGlossary(formatGlossary(chapter.glossary))
      setNotice('Original chapter, glossary and six comprehension questions saved as drafts. Review them before publishing.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The chapter could not be generated.')
    } finally { setBusy(false) }
  }

  async function changeStatus(status: BookStatus) {
    if (!supabase || !activeId) return
    if (status === 'published' && activeBook?.status !== 'approved') {
      setError('A book must be approved before it can be published.'); return
    }
    if (status === 'in_review' && chapters.length === 0) {
      setError('Add at least one chapter before submitting this book for review.'); return
    }
    if (status === 'approved' && activeBook?.language === 'siSwati' && activeBook.language_review_status !== 'approved') {
      setError('A competent siSwati language reviewer must approve the manuscript before editorial approval.'); return
    }
    if (status === 'in_review' || status === 'published') {
      const chapterIds = chapters.map(chapter => chapter.id).filter(Boolean) as string[]
      if (chapters.some(chapter => !chapter.glossary || chapter.glossary.length < 5)) {
        setError('Every chapter needs at least five glossary entries before review or publication.'); return
      }
      if (chapterIds.length !== chapters.length) { setError('Save every chapter before submitting the manuscript.'); return }
      const { data: questionRows, error: questionError } = await supabase.from('studyspace_book_chapter_questions')
        .select('chapter_id,status').in('chapter_id', chapterIds)
      if (questionError) { setError(questionError.message); return }
      const counts = new Map<string, number>()
      const publishedCounts = new Map<string, number>()
      for (const row of questionRows || []) {
        counts.set(row.chapter_id, (counts.get(row.chapter_id) || 0) + 1)
        if (row.status === 'published') publishedCounts.set(row.chapter_id, (publishedCounts.get(row.chapter_id) || 0) + 1)
      }
      if (chapters.some(chapter => (counts.get(chapter.id!) || 0) < 6)) {
        setError('Every chapter needs six comprehension questions with private answer keys before review.'); return
      }
      if (status === 'published' && chapters.some(chapter => (publishedCounts.get(chapter.id!) || 0) < 6)) {
        setError('Publish all six reviewed comprehension questions in every chapter before publishing the book.'); return
      }
    }
    setBusy(true); setError(''); setNotice('')
    const { data: auth } = await supabase.auth.getUser()
    const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() }
    if (status === 'approved') { patch.reviewed_by = auth.user?.id; patch.reviewed_at = new Date().toISOString() }
    if (status === 'published') patch.published_at = new Date().toISOString()
    const { error: statusError } = await supabase.from('studyspace_books').update(patch).eq('id', activeId)
    if (statusError) setError(statusError.message)
    else { setNotice('Book status changed to ' + status.replace('_', ' ') + '.'); await loadBooks(activeId) }
    setBusy(false)
  }

  return <div className="subpage">
    <div className="welcome-row"><div><div className="eyebrow"><BookOpen size={14}/> ORIGINAL LITERATURE</div><h1>Reading library.</h1><p className="page-subtitle">Create, edit, review and publish original Study Space manuscripts. Published chapters are delivered according to each learner’s education level and grade.</p></div><button className="primary-button" onClick={() => { setActiveId(''); setDraft(blank()); setChapters([]); setRevisions([]); setExpandedRevision(null); setChapterNumber(1); setChapterTitle(''); setChapterBody(''); setChapterGlossary(''); setSelectedChapterId('') }}><Plus size={15}/> New book</button></div>
    {notice && <p className="inline-message" role="status">{notice}</p>}
    {error && <p className="inline-message error-message" role="alert">{error}</p>}
    <div className="studio-builder-layout">
      <aside className="panel draft-sidebar"><div className="panel-heading"><div><h2>Manuscripts</h2><p>{books.length} book record(s)</p></div><BookOpen size={18}/></div>
        {loading ? <div className="draft-empty">Loading manuscripts…</div> : books.length ? books.map(book => <button type="button" className={'saved-draft' + (activeId === book.id ? ' active' : '')} key={book.id} onClick={() => selectBook(book)}><div><strong>{book.title}</strong><small>{book.language} · {book.genre} · {book.studyspace_book_chapters?.length || 0} chapters</small><small className={'status-chip status-' + book.status}>{book.status.replace('_',' ')}</small></div></button>) : <div className="draft-empty">No original manuscripts yet. Start with the first title.</div>}
      </aside>
      <section className="panel assignment-setup-panel">
        <div className="panel-heading"><div><h2>{activeId ? 'Edit manuscript' : 'New manuscript'}</h2><p>Metadata controls classification, age suitability and learner visibility.</p></div><ShieldCheck size={19}/></div>
        <div className="studio-form-grid">
          <label className="studio-field studio-field-wide">Title<input value={draft.title} onChange={e=>{update('title',e.target.value);if(!activeId&&!draft.slug)update('slug',slugify(e.target.value))}} maxLength={180}/></label>
          <label className="studio-field">Slug<input value={draft.slug} onChange={e=>update('slug',slugify(e.target.value))}/></label>
          <label className="studio-field">Author<input value={draft.author} onChange={e=>update('author',e.target.value)}/></label>
          <label className="studio-field">Language<select value={draft.language} onChange={e=>{const language=e.target.value as Draft['language'];update('language',language);update('language_review_status',language==='siSwati'?'pending':'not_required');if(language==='English'){update('language_reviewer_name','');update('language_review_notes','')}}}><option>English</option><option>siSwati</option></select></label>
          <label className="studio-field">Genre<input value={draft.genre} onChange={e=>update('genre',e.target.value)} placeholder="Adventure, mystery, science fiction…"/></label>
          <label className="studio-field">Education level<select value={draft.education_level} onChange={e=>{const value=e.target.value;update('education_level',value);if(draft.audience_levels.length===1&&draft.audience_levels[0]===draft.education_level)update('audience_levels',[value])}}><option>Primary</option><option>Secondary High</option><option>High School</option><option>Matric</option><option>Tertiary</option></select></label>
          <label className="studio-field">Visible education levels<input value={draft.audience_levels.join(', ')} onChange={e=>update('audience_levels',e.target.value.split(',').map(x=>x.trim()).filter(Boolean))} placeholder="Primary, Secondary, Secondary High"/></label>
          <label className="studio-field">Visible grades<input value={draft.audience_grades.join(', ')} onChange={e=>update('audience_grades',e.target.value.split(',').map(x=>x.trim()).filter(Boolean))} placeholder="Grade 4, Grade 5 (blank = all grades in levels)"/></label>
          <label className="studio-field">Minimum age<input type="number" min="9" max="120" value={draft.age_min} onChange={e=>update('age_min',Number(e.target.value))}/></label>
          <label className="studio-field">Maximum age<input type="number" min="9" max="120" value={draft.age_max} onChange={e=>update('age_max',Number(e.target.value))}/></label>
          <label className="studio-field">Length<select value={draft.reading_length} onChange={e=>update('reading_length',e.target.value as Draft['reading_length'])}><option value="short">Short</option><option value="medium">Medium</option><option value="long">Long</option></select></label>
          <label className="studio-field">Estimated reading minutes<input type="number" min="1" max="10000" value={draft.estimated_read_minutes} onChange={e=>update('estimated_read_minutes',Number(e.target.value))}/></label>
          <label className="studio-field studio-field-wide">Synopsis<textarea rows={3} value={draft.synopsis} onChange={e=>update('synopsis',e.target.value)} maxLength={5000}/></label>
          <label className="studio-field studio-field-wide">Learning outcomes (one per line)<textarea rows={3} value={draft.learning_outcomes.join('\n')} onChange={e=>update('learning_outcomes',splitLines(e.target.value))}/></label>
          <label className="studio-field studio-field-wide">Editorial notes<textarea rows={2} value={draft.editorial_notes} onChange={e=>update('editorial_notes',e.target.value)} maxLength={5000}/></label>
          {draft.language === 'siSwati' && <>
            <label className="studio-field">siSwati language review<select value={draft.language_review_status} onChange={e=>update('language_review_status',e.target.value as Draft['language_review_status'])}><option value="pending">Pending review</option><option value="approved">Approved by reviewer</option><option value="rejected">Rejected</option></select></label>
            <label className="studio-field">Competent language reviewer<input value={draft.language_reviewer_name || ''} onChange={e=>update('language_reviewer_name',e.target.value)} maxLength={180} placeholder="Reviewer’s confirmed name"/></label>
            <label className="studio-field studio-field-wide">Language review notes<textarea rows={2} value={draft.language_review_notes} onChange={e=>update('language_review_notes',e.target.value)} maxLength={3000}/></label>
            <p className="draft-empty">siSwati manuscripts cannot be approved or published until a competent language reviewer is named and records approval.</p>
          </>}
        </div>
        <div className="studio-actions"><button className="primary-button" onClick={()=>void saveBook()} disabled={busy}><Save size={15}/>{busy?'Saving…':'Save manuscript details'}</button></div>
        {activeBook && <><div className="settings-divider"/><div className="panel-heading"><div><h2>Chapters</h2><p>{chapters.length} chapter(s) · Manuscript v{activeBook.version}</p></div><div className="studio-actions"><button type="button" className="secondary-button" onClick={()=>void generateChapter()} disabled={busy || activeBook.status !== 'draft'}><Sparkles size={15}/> Generate next chapter</button><button type="button" className="secondary-button" onClick={startNewChapter} aria-label="Add a new chapter"><Plus size={15}/> New chapter</button></div></div>
          <div className="studio-form-grid"><label className="studio-field">Chapter number<input type="number" min="1" max="300" value={chapterNumber} onChange={e=>setChapterNumber(Number(e.target.value))}/></label><label className="studio-field">Chapter title<input value={chapterTitle} onChange={e=>setChapterTitle(e.target.value)} maxLength={180}/></label><label className="studio-field studio-field-wide">Chapter manuscript<textarea rows={14} value={chapterBody} onChange={e=>setChapterBody(e.target.value)} placeholder="Write the complete chapter here. Keep the narrative original, coherent and age-appropriate."/></label><label className="studio-field studio-field-wide">Chapter glossary (one entry per line: term | definition | example | translation)<textarea rows={5} value={chapterGlossary} onChange={e=>setChapterGlossary(e.target.value)} placeholder="ecosystem | A community of living things and their environment | The river ecosystem supports fish and plants | imvelo yendalo"/></label></div>
          <div className="studio-actions"><button className="primary-button" onClick={()=>void saveChapter()} disabled={busy}><Save size={15}/> Save chapter & glossary · {countWords(chapterBody)} words</button></div>
          <div className="saved-draft-list">{chapters.map(chapter=><button type="button" className={'saved-draft' + (selectedChapterId===chapter.id?' active':'')} key={chapter.chapter_number} onClick={()=>{setSelectedChapterId(chapter.id||'');setChapterNumber(chapter.chapter_number);setChapterTitle(chapter.title);setChapterBody(chapter.body);setChapterGlossary(formatGlossary(chapter.glossary||[]))}}><div><strong>Chapter {chapter.chapter_number}: {chapter.title}</strong><small>{chapter.word_count} words · v{chapter.version||1} · {(chapter.glossary||[]).length} glossary entries</small></div><Eye size={15}/></button>)}</div>
           {selectedChapterId && <BookChapterQuestionsManager chapterId={selectedChapterId} language={activeBook.language}/>}
          <div className="settings-divider"/><div className="panel-heading"><div><h2>Revision history</h2><p>Immutable snapshots captured before manuscript and chapter edits.</p></div><BookOpen size={18}/></div>
          {revisions.length ? <div className="saved-draft-list">{revisions.map(revision=><div className="saved-draft" key={revision.id}><div><strong>Version {revision.version} · {revision.snapshot?.book?.title || draft.title}</strong><small>{new Date(revision.created_at).toLocaleString()} · {revision.snapshot?.chapters?.length || 0} chapter(s)</small>{expandedRevision===revision.id&&<small>{(revision.snapshot?.chapters||[]).map(chapter=>'Chapter '+chapter.chapter_number+': '+chapter.title+' ('+chapter.word_count+' words)').join(' · ') || 'No chapters in this snapshot'}</small>}</div><button type="button" className="secondary-button" onClick={()=>setExpandedRevision(expandedRevision===revision.id?null:revision.id)}>{expandedRevision===revision.id?'Hide':'View'} snapshot</button></div>)}</div> : <p className="draft-empty">No prior revisions yet. The first snapshot is captured automatically when this manuscript is edited.</p>}
                    <div className="settings-divider"/><div className="panel-heading"><div><h2>Editorial workflow</h2><p>Review before learners can access the manuscript.</p></div><ShieldCheck size={18}/></div>
          <div className="studio-actions"><button className="secondary-button" onClick={()=>void changeStatus('in_review')} disabled={busy}><Send size={15}/> Submit for review</button><button className="secondary-button" onClick={()=>void changeStatus('approved')} disabled={busy||activeBook.status!=='in_review'}><Check size={15}/> Approve</button><button className="primary-button" onClick={()=>void changeStatus('published')} disabled={busy||activeBook.status!=='approved'}><BookOpen size={15}/> Publish</button></div>
        </>}
      </section>
    </div>
    <footer className="page-footer"><span>STUDYSPACE MONITOR · READING LIBRARY</span><span>Versioned manuscripts · editorial review · grade-aware access</span></footer>
  </div>
}
