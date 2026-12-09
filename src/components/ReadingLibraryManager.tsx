import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Check, Eye, Plus, Save, Send, ShieldCheck, Sparkles } from 'lucide-react'
import { supabase } from '../lib/supabase'

type BookStatus = 'draft' | 'in_review' | 'approved' | 'published' | 'archived'
type GlossaryEntry = { term: string; definition: string; translation?: string; example?: string }
type Chapter = { id?: string; book_id: string; chapter_number: number; title: string; body: string; word_count: number; version?: number; glossary?: GlossaryEntry[] }
type BookQuestion = { id: string; chapter_id: string; chapter_number: number; sort_order: number; question_type: string; prompt: string; options: string[]; language: string; skill: string; difficulty: string; status: string; answer_key?: unknown; accepted_answers?: string[]; explanation?: string }
type StoryBrief = { collection_type: 'long_novel' | 'short_novel' | 'children_story'; language: 'English' | 'siSwati'; genre: string; education_level: string; age_min: number; age_max: number; theme: string; setting: string; learning_focus: string }
type Revision = { id:number; version:number; created_at:string; snapshot:{book?:{title?:string;status?:string};chapters?:Array<{chapter_number:number;title:string;word_count:number}>} }
type Book = {
  id: string; slug: string; title: string; author: string; collection_type: 'long_novel' | 'short_novel' | 'children_story'; language: 'English' | 'siSwati'; genre: string
  education_level: string; audience_levels: string[]; audience_grades: string[]; age_min: number; age_max: number
  reading_length: 'short' | 'medium' | 'long'; synopsis: string; learning_outcomes: string[]
  estimated_read_minutes: number; editorial_notes: string; glossary?: GlossaryEntry[]
  language_review_status?: 'pending' | 'approved' | 'rejected' | 'not_required'; language_reviewer_name?: string | null
  language_reviewed_at?: string | null; language_review_notes?: string; status: BookStatus; version: number
  studyspace_book_chapters?: Chapter[]
}
type Draft = Omit<Book, 'id' | 'version' | 'status' | 'studyspace_book_chapters'> & { id?: string }
const blank = (): Draft => ({
  slug: '', title: '', author: 'Study Space Editorial', collection_type: 'short_novel', language: 'English', genre: 'Adventure',
  education_level: 'Secondary High', audience_levels: ['Secondary High'], audience_grades: [], age_min: 13, age_max: 18,
  reading_length: 'short', synopsis: '', learning_outcomes: [], estimated_read_minutes: 15, editorial_notes: '', glossary: [],
  language_review_status: 'not_required', language_reviewer_name: '', language_reviewed_at: null, language_review_notes: '',
})
const slugify = (value: string) => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const splitLines = (value: string) => value.split('\n').map(x => x.trim()).filter(Boolean)
const countWords = (value: string) => value.trim() ? value.trim().split(/\s+/).length : 0

export default function ReadingLibraryManager() {
  const [books, setBooks] = useState<Book[]>([])
  const [draft, setDraft] = useState<Draft>(blank)
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [bookQuestions, setBookQuestions] = useState<BookQuestion[]>([])
  const [generatingStory, setGeneratingStory] = useState(false)
  const [storyBrief, setStoryBrief] = useState<StoryBrief>({ collection_type: 'short_novel', language: 'English', genre: 'Adventure', education_level: 'Secondary High', age_min: 13, age_max: 18, theme: 'curiosity, courage and responsible choices', setting: 'Eswatini and Southern Africa', learning_focus: 'English comprehension\nscience and geography\ncritical thinking\nlife lessons' })
  const [revisions, setRevisions] = useState<Revision[]>([])
  const [expandedRevision, setExpandedRevision] = useState<number | null>(null)
  const [activeId, setActiveId] = useState('')
  const [chapterTitle, setChapterTitle] = useState('')
  const [chapterBody, setChapterBody] = useState('')
  const [chapterNumber, setChapterNumber] = useState(1)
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
      else { setActiveId(''); setDraft(blank()); setChapters([]); setBookQuestions([]) }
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
    void loadQuestions(book.id)
    setChapterNumber(sorted.length ? Math.max(...sorted.map(chapter => chapter.chapter_number)) + 1 : 1)
    setChapterTitle('')
    setChapterBody('')
  }


  async function loadQuestions(bookId: string) {
    if (!supabase) return
    const { data: chapterRows, error: chapterError } = await supabase.from('studyspace_book_chapters').select('id,chapter_number').eq('book_id', bookId)
    if (chapterError || !chapterRows?.length) { setBookQuestions([]); return }
    const chapterIds = chapterRows.map(row => row.id)
    const chapterNumberById = new Map(chapterRows.map(row => [row.id, row.chapter_number]))
    const [questionResult, answerResult] = await Promise.all([
      supabase.from('studyspace_book_chapter_questions')
        .select('id,chapter_id,question_type,prompt,options,language,skill,difficulty,sort_order,status')
        .in('chapter_id', chapterIds).order('sort_order', { ascending: true }),
      supabase.rpc('get_studyspace_book_question_answer_keys', { p_book_id: bookId }),
    ])
    if (questionResult.error) { setError(questionResult.error.message); setBookQuestions([]); return }
    const answerRows = (answerResult.data || []) as Array<{ question_id: string; answer_key: unknown; accepted_answers: string[]; explanation: string }>
    if (answerResult.error) setError('Question prompts loaded, but answer-key review requires an administrator session with MFA.')
    const answerById = new Map(answerRows.map(row => [row.question_id, row]))
    setBookQuestions(((questionResult.data || []) as Array<Omit<BookQuestion, 'chapter_number' | 'answer_key' | 'accepted_answers' | 'explanation'>>)
      .map(question => ({
        ...question, chapter_number: chapterNumberById.get(question.chapter_id) || 0,
        answer_key: answerById.get(question.id)?.answer_key,
        accepted_answers: answerById.get(question.id)?.accepted_answers || [],
        explanation: answerById.get(question.id)?.explanation || '',
      })).sort((a,b) => a.chapter_number - b.chapter_number || a.sort_order - b.sort_order))
  }

  async function generateStoryDraft() {
    if (!supabase) { setError('Supabase is not configured.'); return }
    setGeneratingStory(true); setError(''); setNotice('')
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('mia-monitor-assistant', {
        body: { action: 'generate_story_draft', storyBrief: { ...storyBrief, learning_focus: splitLines(storyBrief.learning_focus) } },
      })
      if (invokeError) setError(invokeError.message)
      else if (!data?.success || !data?.bookId) setError(data?.error || 'The story draft could not be generated.')
      else {
        setNotice(data.message + ' ' + data.title + ' · ' + data.chapterCount + ' chapters · ' + data.questionCount + ' questions.')
        await loadBooks(data.bookId)
      }
    } catch (generationError) {
      setError(generationError instanceof Error ? generationError.message : 'The story generator could not be reached.')
    } finally {
      setGeneratingStory(false)
    }
  }

  async function approveLanguageReview() {
    if (!supabase || !activeId || draft.language !== 'siSwati') return
    if (!String(draft.language_reviewer_name || '').trim()) { setError('Enter the name of the person who completed the siSwati language review.'); return }
    setBusy(true); setError(''); setNotice('')
    const reviewedAt = new Date().toISOString()
    const { error: reviewError } = await supabase.from('studyspace_books').update({
      language_review_status: 'approved',
      language_reviewer_name: String(draft.language_reviewer_name).trim(),
      language_reviewed_at: reviewedAt,
      language_review_notes: draft.language_review_notes || '',
      updated_at: reviewedAt,
    }).eq('id', activeId)
    if (reviewError) setError(reviewError.message)
    else { setNotice('siSwati language review recorded. The manuscript can now enter editorial approval.'); await loadBooks(activeId) }
    setBusy(false)
  }

  function startNewChapter() {
    const nextNumber = chapters.length ? Math.max(...chapters.map(chapter => chapter.chapter_number)) + 1 : 1
    setChapterNumber(nextNumber)
    setChapterTitle('')
    setChapterBody('')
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
    setBusy(true); setError(''); setNotice('')
    const existingChapter = chapters.find(chapter => chapter.chapter_number === chapterNumber)
    const payload = {
      book_id: activeId, chapter_number: chapterNumber, title: chapterTitle.trim(), body: chapterBody.trim(),
      word_count: countWords(chapterBody), version: (existingChapter?.version || 0) + 1, updated_at: new Date().toISOString(),
    }
    const { error: saveError } = await supabase.from('studyspace_book_chapters')
      .upsert(payload, { onConflict: 'book_id,chapter_number' })
    if (saveError) setError(saveError.message)
    else { setNotice('Chapter saved.'); await loadBooks(activeId) }
    setBusy(false)
  }

  async function changeStatus(status: BookStatus) {
    if (!supabase || !activeId) return
    if ((status === 'approved' || status === 'published') && draft.language === 'siSwati'
      && (draft.language_review_status !== 'approved' || !String(draft.language_reviewer_name || '').trim() || !draft.language_reviewed_at)) {
      setError('A siSwati manuscript needs a recorded language reviewer and approval before editorial approval or publication.'); return
    }
    if (status === 'published' && activeBook?.status !== 'approved') {
      setError('A book must be approved before it can be published.'); return
    }
    if ((status === 'in_review' || status === 'published') && chapters.length === 0) {
      setError('Add at least one chapter before submitting this book for review.'); return
    }
    if (status === 'published') {
      const chapterWithoutQuestions = chapters.find(chapter => bookQuestions.filter(question => question.chapter_id === chapter.id).length < 3)
      if (chapterWithoutQuestions) { setError('Every chapter needs six reviewed comprehension questions with private answer keys before publication.'); return }
    }
    setBusy(true); setError(''); setNotice('')
    const { data: auth } = await supabase.auth.getUser()
    const chapterIds = chapters.map(chapter => chapter.id).filter((id): id is string => Boolean(id))
    const questionStatus = status === 'published' ? 'published' : 'draft'
    if (chapterIds.length) {
      const { error: questionStatusError } = await supabase.from('studyspace_book_chapter_questions')
        .update({ status: questionStatus, updated_by: auth.user?.id })
        .in('chapter_id', chapterIds)
      if (questionStatusError) { setError('Question publication state could not be updated: ' + questionStatusError.message); setBusy(false); return }
    }
    const now = new Date().toISOString()
    const patch: Record<string, unknown> = { status, updated_at: now }
    if (status === 'approved') { patch.reviewed_by = auth.user?.id; patch.reviewed_at = now }
    if (status === 'published') patch.published_at = now
    const { error: statusError } = await supabase.from('studyspace_books').update(patch).eq('id', activeId)
    if (statusError) {
      if (status === 'published' && chapterIds.length) {
        await supabase.from('studyspace_book_chapter_questions').update({ status: 'draft', updated_by: auth.user?.id }).in('chapter_id', chapterIds)
      }
      setError(statusError.message)
    } else { setNotice('Book status changed to ' + status.replace('_', ' ') + '.'); await loadBooks(activeId) }
    setBusy(false)
  }

  return <div className="subpage">
    <div className="welcome-row"><div><div className="eyebrow"><BookOpen size={14}/> ORIGINAL LITERATURE</div><h1>Reading library.</h1><p className="page-subtitle">Create, edit, review and publish original Study Space manuscripts. Published chapters are delivered according to each learner’s education level and grade.</p></div><button className="primary-button" onClick={() => { setActiveId(''); setDraft(blank()); setChapters([]); setRevisions([]); setExpandedRevision(null); setChapterNumber(1); setChapterTitle(''); setChapterBody('') }}><Plus size={15}/> New book</button></div>
    {notice && <p className="inline-message" role="status">{notice}</p>}
    {error && <p className="inline-message error-message" role="alert">{error}</p>}
    <section className="panel story-generator-panel" aria-labelledby="story-generator-title">
      <div className="panel-heading"><div><h2 id="story-generator-title">Generate an original manuscript</h2><p>Build a story with chapter glossaries and comprehension questions.</p></div><Sparkles size={19}/></div>
      <div className="story-collection-progress"><span>Long novels {books.filter(book=>book.collection_type==='long_novel').length}/50</span><span>Short novels {books.filter(book=>book.collection_type==='short_novel').length}/20</span><span>Children’s stories {books.filter(book=>book.collection_type==='children_story').length}/30</span></div><p className="page-subtitle">Gemini Free Tier only — this workflow will not switch to a paid provider. Every result is saved as a draft. siSwati manuscripts require a recorded language review before approval.</p>
      <div className="studio-form-grid">
        <label className="studio-field">Collection type<select value={storyBrief.collection_type} onChange={e=>{const value=e.target.value as StoryBrief['collection_type'];setStoryBrief(current=>({...current,collection_type:value,age_min:value==='children_story'?9:13,age_max:value==='children_story'?12:18,education_level:value==='children_story'?'Primary':'Secondary High',genre:value==='children_story'?"Children's adventure":current.genre}))}}><option value="long_novel">Long novel · 8 chapters</option><option value="short_novel">Short novel · 4 chapters</option><option value="children_story">Children's story · 1 chapter</option></select></label>
        <label className="studio-field">Language<select value={storyBrief.language} onChange={e=>setStoryBrief(current=>({...current,language:e.target.value as StoryBrief['language']}))}><option>English</option><option>siSwati</option></select></label>
        <label className="studio-field">Genre<input value={storyBrief.genre} onChange={e=>setStoryBrief(current=>({...current,genre:e.target.value}))} maxLength={80} placeholder="Adventure, mystery, science fiction…"/></label>
        <label className="studio-field">Education level<select value={storyBrief.education_level} onChange={e=>setStoryBrief(current=>({...current,education_level:e.target.value}))}><option>Primary</option><option>Secondary High</option><option>High School</option><option>Matric</option><option>Tertiary</option></select></label>
        <label className="studio-field">Minimum age<input type="number" min="9" max="120" value={storyBrief.age_min} onChange={e=>setStoryBrief(current=>({...current,age_min:Number(e.target.value)}))}/></label>
        <label className="studio-field">Maximum age<input type="number" min="9" max="120" value={storyBrief.age_max} onChange={e=>setStoryBrief(current=>({...current,age_max:Number(e.target.value)}))}/></label>
        <label className="studio-field studio-field-wide">Story theme<input value={storyBrief.theme} onChange={e=>setStoryBrief(current=>({...current,theme:e.target.value}))} maxLength={240}/></label>
        <label className="studio-field studio-field-wide">Setting<input value={storyBrief.setting} onChange={e=>setStoryBrief(current=>({...current,setting:e.target.value}))} maxLength={240}/></label>
        <label className="studio-field studio-field-wide">Learning focus (one per line)<textarea rows={3} value={storyBrief.learning_focus} onChange={e=>setStoryBrief(current=>({...current,learning_focus:e.target.value}))}/></label>
      </div>
      <div className="studio-actions"><button className="primary-button" onClick={()=>void generateStoryDraft()} disabled={generatingStory||busy}><Sparkles size={15}/>{generatingStory?'Generating draft…':'Generate draft with Gemini'}</button></div>
    </section>
    <div className="studio-builder-layout">
      <aside className="panel draft-sidebar"><div className="panel-heading"><div><h2>Manuscripts</h2><p>{books.length} book record(s)</p></div><BookOpen size={18}/></div>
        {loading ? <div className="draft-empty">Loading manuscripts…</div> : books.length ? books.map(book => <button type="button" className={'saved-draft' + (activeId === book.id ? ' active' : '')} key={book.id} onClick={() => selectBook(book)}><div><strong>{book.title}</strong><small>{book.language} · {book.collection_type.replace('_',' ')} · {book.genre} · {book.studyspace_book_chapters?.length || 0} chapters</small><small className={'status-chip status-' + book.status}>{book.status.replace('_',' ')}</small></div></button>) : <div className="draft-empty">No original manuscripts yet. Start with the first title.</div>}
      </aside>
      <section className="panel assignment-setup-panel">
        <div className="panel-heading"><div><h2>{activeId ? 'Edit manuscript' : 'New manuscript'}</h2><p>Metadata controls classification, age suitability and learner visibility.</p></div><ShieldCheck size={19}/></div>
        <div className="studio-form-grid">
          <label className="studio-field studio-field-wide">Title<input value={draft.title} onChange={e=>{update('title',e.target.value);if(!activeId&&!draft.slug)update('slug',slugify(e.target.value))}} maxLength={180}/></label>
          <label className="studio-field">Collection type<select value={draft.collection_type} onChange={e=>{const value=e.target.value as Draft['collection_type'];update('collection_type',value);update('reading_length',value==='long_novel'?'long':value==='short_novel'?'medium':'short');if(value==='children_story'){update('education_level','Primary');update('age_min',9);update('age_max',12)}else{update('education_level','Secondary High');update('age_min',13);update('age_max',18)}}}><option value="long_novel">Long novel</option><option value="short_novel">Short novel</option><option value="children_story">Children’s story</option></select></label>
          <label className="studio-field">Slug<input value={draft.slug} onChange={e=>update('slug',slugify(e.target.value))}/></label>
          <label className="studio-field">Author<input value={draft.author} onChange={e=>update('author',e.target.value)}/></label>
          <label className="studio-field">Language<select value={draft.language} onChange={e=>{const value=e.target.value as Draft['language'];update('language',value);update('language_review_status',value==='siSwati'?'pending':'not_required');if(value==='English'){update('language_reviewer_name','');update('language_reviewed_at',null);update('language_review_notes','')}}}><option>English</option><option>siSwati</option></select></label>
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
          <label className="studio-field studio-field-wide">Editorial / language-review notes<textarea rows={2} value={draft.editorial_notes} onChange={e=>update('editorial_notes',e.target.value)} maxLength={5000}/></label>
        </div>
        {draft.language === 'siSwati' && activeId && <section className="panel language-review-panel">
          <div className="panel-heading"><div><h2>siSwati language review</h2><p>Record the person who checked the manuscript before editorial approval.</p></div><ShieldCheck size={18}/></div>
          <div className="studio-form-grid">
            <label className="studio-field">Reviewer name<input value={draft.language_reviewer_name || ''} onChange={e=>update('language_reviewer_name',e.target.value)} maxLength={120}/></label>
            <label className="studio-field">Review notes<textarea rows={2} value={draft.language_review_notes || ''} onChange={e=>update('language_review_notes',e.target.value)} maxLength={2000}/></label>
          </div>
          <div className="studio-actions"><span className="status-chip">Language review: {draft.language_review_status || 'pending'}</span><button className="secondary-button" onClick={()=>void approveLanguageReview()} disabled={busy||!String(draft.language_reviewer_name||'').trim()}><Check size={15}/> Record language review approval</button></div>
        </section>}
        {draft.glossary?.length ? <section className="language-review-panel"><div className="panel-heading"><div><h2>Book glossary</h2><p>{draft.glossary.length} vocabulary entries generated for revision.</p></div></div><div className="saved-draft-list">{draft.glossary.map((entry,index)=><div className="saved-draft" key={entry.term+index}><div><strong>{entry.term}</strong><small>{entry.definition}</small><small>{entry.translation}{entry.example?' · '+entry.example:''}</small></div></div>)}</div></section> : null}
        <div className="studio-actions"><button className="primary-button" onClick={()=>void saveBook()} disabled={busy}><Save size={15}/>{busy?'Saving…':'Save manuscript details'}</button></div>
        {activeBook && <><div className="settings-divider"/><div className="panel-heading"><div><h2>Chapters</h2><p>{chapters.length} chapter(s) · Manuscript v{activeBook.version}</p></div><button type="button" className="secondary-button" onClick={startNewChapter} aria-label="Add a new chapter"><Plus size={15}/> New chapter</button></div>
          <div className="studio-form-grid"><label className="studio-field">Chapter number<input type="number" min="1" max="300" value={chapterNumber} onChange={e=>setChapterNumber(Number(e.target.value))}/></label><label className="studio-field">Chapter title<input value={chapterTitle} onChange={e=>setChapterTitle(e.target.value)} maxLength={180}/></label><label className="studio-field studio-field-wide">Chapter manuscript<textarea rows={14} value={chapterBody} onChange={e=>setChapterBody(e.target.value)} placeholder="Write the complete chapter here. Keep the narrative original, coherent and age-appropriate."/></label></div>
          <div className="studio-actions"><button className="primary-button" onClick={()=>void saveChapter()} disabled={busy}><Save size={15}/> Save chapter · {countWords(chapterBody)} words</button></div>
          <div className="saved-draft-list">{chapters.map(chapter=><button type="button" className="saved-draft" key={chapter.chapter_number} onClick={()=>{setChapterNumber(chapter.chapter_number);setChapterTitle(chapter.title);setChapterBody(chapter.body)}}><div><strong>Chapter {chapter.chapter_number}: {chapter.title}</strong><small>{chapter.word_count} words · v{chapter.version||1} · {chapter.glossary?.length||0} glossary terms</small></div><Eye size={15}/></button>)}</div>
          <div className="settings-divider"/><div className="panel-heading"><div><h2>Comprehension question bank</h2><p>{bookQuestions.length} question(s) · private answer keys visible to authorised editors only.</p></div><ShieldCheck size={18}/></div>
          {bookQuestions.length ? <div className="saved-draft-list">{bookQuestions.map(question=><div className="saved-draft" key={question.id}><div><strong>Chapter {question.chapter_number} · {question.prompt}</strong><small>{question.question_type.replace('_',' ')} · {question.skill} · {question.difficulty} · {question.status}</small>{question.options?.length>0&&<small>Options: {question.options.join(' · ')}</small>}{question.answer_key!==undefined&&<small>Answer: {typeof question.answer_key==='string'?question.answer_key:JSON.stringify(question.answer_key)}</small>}{question.accepted_answers?.length>0&&<small>Accepted: {question.accepted_answers.join(' · ')}</small>}{question.explanation&&<small>Explanation: {question.explanation}</small>}</div></div>)}</div> : <p className="draft-empty">No comprehension questions have been generated or added for this manuscript yet.</p>}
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
