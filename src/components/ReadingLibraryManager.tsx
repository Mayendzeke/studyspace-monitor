import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Check, Eye, Plus, Save, Send, ShieldCheck, Sparkles } from 'lucide-react'
import { supabase } from '../lib/supabase'
import BookChapterQuestionsManager from './BookChapterQuestionsManager'
import ReadingRoomBulkImporter from './ReadingRoomBulkImporter'
import ReadingLibraryBatchCompleter from './ReadingLibraryBatchCompleter'

type BookStatus = 'draft' | 'in_review' | 'approved' | 'published' | 'archived'
type StoryBrief = { collection_type: 'long_novel' | 'short_novel' | 'children_story'; language: 'English' | 'siSwati'; genre: string; education_level: string; age_min: number; age_max: number; theme: string; setting: string; learning_focus: string }
type GlossaryItem = { term:string; definition:string; example?:string }
type ChapterQuestion = { id:string; question_type:string; prompt:string; options:string[]; language:string; skill:string; difficulty:string; sort_order:number; status:string }
type Chapter = { id?: string; book_id: string; chapter_number: number; title: string; body: string; word_count: number; glossary:GlossaryItem[]; studyspace_book_chapter_questions?:ChapterQuestion[]; version?: number }
type Revision = { id:number; version:number; created_at:string; snapshot:{book?:{title?:string;status?:string};chapters?:Array<{chapter_number:number;title:string;word_count:number}>} }
type BookEditorialReviewRecord = { id:string; review_scope:'manuscript'|'assessment'; recommendation:'approve'|'revise'|'reject'; reviewed_at:string; created_at:string }
type Book = {
  id: string; slug: string; title: string; author: string; collection_type: 'long_novel' | 'short_novel' | 'children_story'; language: 'English' | 'siSwati'; genre: string
  education_level: string; audience_levels: string[]; audience_grades: string[]; age_min: number; age_max: number
  reading_length: 'short' | 'medium' | 'long'; synopsis: string; learning_outcomes: string[]
  estimated_read_minutes: number; editorial_notes: string; language_review_status:'not_required'|'pending'|'approved'|'rejected'; language_review_notes:string; language_reviewer_name?: string | null; language_reviewed_at?: string | null; status: BookStatus; version: number
  studyspace_book_chapters?: Chapter[]
  studyspace_book_editorial_reviews?: BookEditorialReviewRecord[]
}
type Draft = Omit<Book, 'id' | 'version' | 'status' | 'studyspace_book_chapters'> & { id?: string }
const blank = (): Draft => ({
  slug: '', title: '', author: 'Study Space Editorial', collection_type: 'short_novel', language: 'English', genre: 'Adventure',
  education_level: 'Primary', audience_levels: ['Primary'], audience_grades: [], age_min: 9, age_max: 120,
  reading_length: 'short', synopsis: '', learning_outcomes: [], estimated_read_minutes: 15, editorial_notes: '', language_review_status:'not_required', language_review_notes:'', language_reviewer_name:'', language_reviewed_at:null,
})
const slugify = (value: string) => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const splitLines = (value: string) => value.split('\n').map(x => x.trim()).filter(Boolean)
const countWords = (value: string) => value.trim() ? value.trim().split(/\s+/).length : 0

function latestBookReview(book: Book, scope: BookEditorialReviewRecord['review_scope']) {
  return [...(book.studyspace_book_editorial_reviews || [])]
    .filter(review => review.review_scope === scope)
    .sort((a,b) => Date.parse(b.reviewed_at) - Date.parse(a.reviewed_at)
      || Date.parse(b.created_at) - Date.parse(a.created_at)
      || b.id.localeCompare(a.id))[0]
}

function bookHasFormalApprovals(book: Book) {
  return latestBookReview(book,'manuscript')?.recommendation === 'approve'
    && latestBookReview(book,'assessment')?.recommendation === 'approve'
}

function bookReviewSummary(book: Book) {
  const status = (scope: BookEditorialReviewRecord['review_scope']) => {
    const review = latestBookReview(book,scope)
    return review ? review.recommendation.replace('_',' ') : 'not recorded'
  }
  return 'Manuscript: ' + status('manuscript') + ' · Assessment: ' + status('assessment')
}

export default function ReadingLibraryManager() {
  const [books, setBooks] = useState<Book[]>([])
  const [draft, setDraft] = useState<Draft>(blank)
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [selectedQuestionChapterId, setSelectedQuestionChapterId] = useState('')
  const [generatingStory, setGeneratingStory] = useState(false)
  const [storyBrief, setStoryBrief] = useState<StoryBrief>({ collection_type: 'short_novel', language: 'English', genre: 'Adventure', education_level: 'Secondary High', age_min: 13, age_max: 18, theme: 'curiosity, courage and responsible choices', setting: 'Eswatini and Southern Africa', learning_focus: 'English comprehension\nscience and geography\ncritical thinking\nlife lessons' })
  const [revisions, setRevisions] = useState<Revision[]>([])
  const [expandedRevision, setExpandedRevision] = useState<number | null>(null)
  const [activeId, setActiveId] = useState('')
  const [chapterTitle, setChapterTitle] = useState('')
  const [chapterBody, setChapterBody] = useState('')
  const [chapterNumber, setChapterNumber] = useState(1)
  const [glossaryText, setGlossaryText] = useState('')
  const [questionPrompt, setQuestionPrompt] = useState('')
  const [questionOptionsText, setQuestionOptionsText] = useState('')
  const [questionAnswer, setQuestionAnswer] = useState('')
  const [questionExplanation, setQuestionExplanation] = useState('')
  const [questionType, setQuestionType] = useState('multiple_choice')
  const [questionSkill, setQuestionSkill] = useState('literal')
  const [questionDifficulty, setQuestionDifficulty] = useState('medium')
  const [questionLanguage, setQuestionLanguage] = useState<'English'|'siSwati'>('English')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const activeBook = useMemo(() => books.find(book => book.id === activeId) || null, [books, activeId])

  async function loadBooks(preferredId?: string) {
    if (!supabase) { setError('Supabase is not configured.'); setLoading(false); return }
    setLoading(true); setError('')
    const { data, error: loadError } = await supabase.from('studyspace_books')
      .select('*, studyspace_book_chapters(id,book_id,chapter_number,title,body,word_count,version,glossary,studyspace_book_chapter_questions(id,question_type,prompt,options,language,skill,difficulty,sort_order,status)), studyspace_book_editorial_reviews(id,review_scope,recommendation,reviewed_at,created_at)')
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
    setSelectedQuestionChapterId('')
    void loadRevisions(book.id)
    const { id, status, version, studyspace_book_chapters, ...fields } = book
    setDraft(fields)
    const sorted = [...(studyspace_book_chapters || [])].sort((a,b) => a.chapter_number - b.chapter_number)
    setChapters(sorted)
    const nextChapter = sorted.length ? Math.max(...sorted.map(chapter => chapter.chapter_number)) + 1 : 1
    setChapterNumber(nextChapter)
    setChapterTitle('')
    setChapterBody('')
    setGlossaryText('')
    setQuestionPrompt('');setQuestionOptionsText('');setQuestionAnswer('');setQuestionExplanation('')

  }

  function startNewChapter() {
    const nextNumber = chapters.length ? Math.max(...chapters.map(chapter => chapter.chapter_number)) + 1 : 1
    setChapterNumber(nextNumber)
    setChapterTitle('')
    setChapterBody('')
    setGlossaryText('')
    setQuestionPrompt('');setQuestionOptionsText('');setQuestionAnswer('');setQuestionExplanation('')
    setError('')
    setNotice('')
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
        setNotice(data.message + ' ' + data.title + ' · Opening chapter 1 of ' + data.plannedChapterCount + ' planned chapters · ' + data.questionCount + ' questions.')
        await loadBooks(data.bookId)
      }
    } catch (generationError) {
      setError(generationError instanceof Error ? generationError.message : 'The story generator could not be reached.')
    } finally {
      setGeneratingStory(false)
    }
  }

  async function generateChapter() {
    if (!supabase || !activeId || !activeBook) { setError('Save the manuscript details before generating a chapter.'); return }
    if (activeBook.status !== 'draft') { setError('Return the manuscript to draft before generating new chapters.'); return }
    if (activeBook.synopsis.trim().length < 40 || activeBook.learning_outcomes.length < 2) {
      setError('Save a synopsis of at least 40 characters and at least two learning outcomes before generation.'); return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      const shortChapterToExpand = chapters.find(chapter => countWords(chapter.body) < 3000)
      const { data, error: generationError } = await supabase.functions.invoke('mia-monitor-assistant', {
        body: { action: 'prepare_story_chapter', bookId: activeId, ...(shortChapterToExpand ? { chapterNumber: shortChapterToExpand.chapter_number } : {}) },
      })
      if (generationError) throw generationError
      if (!data?.success || !data?.chapter || !Array.isArray(data.questions)) throw new Error(data?.error || 'The story generator returned incomplete content.')
      const chapterNumberToSave = Number(data.chapterNumber)
      const chapter = data.chapter as { title: string; body: string; word_count: number; glossary: GlossaryItem[] }
      if (data.isRevision && shortChapterToExpand?.id) {
        const previousMinutes = Math.max(1, Math.ceil(countWords(shortChapterToExpand.body) / 200))
        const revisedMinutes = Math.max(1, Math.ceil(chapter.word_count / 200))
        const { error: revisionError } = await supabase.from('studyspace_book_chapters').update({
          title: chapter.title, body: chapter.body, word_count: chapter.word_count,
          version: (shortChapterToExpand.version || 1) + 1, glossary: chapter.glossary,
        }).eq('id', shortChapterToExpand.id)
        if (revisionError) throw new Error(revisionError.message)
        const { error: bookUpdateError } = await supabase.from('studyspace_books').update({
          estimated_read_minutes: Math.max(1, activeBook.estimated_read_minutes - previousMinutes + revisedMinutes),
          updated_at: new Date().toISOString(),
        }).eq('id', activeId)
        if (bookUpdateError) throw bookUpdateError
        await loadBooks(activeId)
        setSelectedQuestionChapterId(shortChapterToExpand.id)
        setChapterNumber(shortChapterToExpand.chapter_number)
        setChapterTitle(chapter.title); setChapterBody(chapter.body); setGlossaryText((chapter.glossary || []).map(item => item.term + ' | ' + item.definition).join('\\n'))
        setNotice('Chapter ' + shortChapterToExpand.chapter_number + ' expanded to ' + chapter.word_count.toLocaleString() + ' words. Its existing six comprehension questions remain attached; review them for alignment.')
        return
      }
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
      setSelectedQuestionChapterId(chapterRow.id); setChapterNumber(chapterNumberToSave)
      setChapterTitle(chapter.title); setChapterBody(chapter.body); setGlossaryText((chapter.glossary || []).map(item => item.term + ' | ' + item.definition).join('\n'))
      setNotice('Original chapter, glossary and six comprehension questions saved as drafts. Review them before publishing.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The chapter could not be generated.')
    } finally { setBusy(false) }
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
    const glossaryLines = glossaryText.split('\n').map(line=>line.trim()).filter(Boolean)
    const glossary = glossaryLines.map(line=>{const split=line.indexOf('|');return split>0?{term:line.slice(0,split).trim(),definition:line.slice(split+1).trim()}:null})
    if (glossary.some(item=>!item||!item.term||!item.definition)) { setError('Each glossary entry must use: word | meaning.'); return }
    const existingChapter = chapters.find(chapter => chapter.chapter_number === chapterNumber)
    const payload = {
      book_id: activeId, chapter_number: chapterNumber, title: chapterTitle.trim(), body: chapterBody.trim(), glossary,
      word_count: countWords(chapterBody), version: (existingChapter?.version || 0) + 1, updated_at: new Date().toISOString(),
    }
    const { error: saveError } = await supabase.from('studyspace_book_chapters')
      .upsert(payload, { onConflict: 'book_id,chapter_number' })
    if (saveError) setError(saveError.message)
    else { setNotice('Chapter saved.'); await loadBooks(activeId) }
    setBusy(false)
  }


  async function saveChapterQuestion() {
    if (!supabase || !activeId) { setError('Save the manuscript first.'); return }
    const chapter = chapters.find(item=>item.chapter_number===chapterNumber)
    if (!chapter?.id) { setError('Save this chapter before adding comprehension activities.'); return }
    const prompt = questionPrompt.trim(), answer = questionAnswer.trim()
    const options = questionOptionsText.split('\n').map(item=>item.trim()).filter(Boolean)
    if (!prompt || !answer) { setError('Add the question and its correct answer.'); return }
    if (questionType==='multiple_choice' && (options.length<2 || !options.includes(answer))) { setError('A multiple-choice question needs at least two options and an answer that exactly matches one option.'); return }
    if ((questionType==='true_false') && options.length===0) { options.push('True','False') }
    setBusy(true);setError('');setNotice('')
    const {data:question,error:questionError}=await supabase.from('studyspace_book_chapter_questions').insert({
      chapter_id:chapter.id,question_type:questionType,prompt,options,language:questionLanguage,skill:questionSkill,difficulty:questionDifficulty,
      sort_order:(chapter.studyspace_book_chapter_questions||[]).length,status:'draft'
    }).select('id').single()
    if(questionError||!question){setError(questionError?.message||'The question could not be created.');setBusy(false);return}
    const {error:keyError}=await supabase.rpc('save_studyspace_book_question_answer_key',{
      p_question_id:question.id,p_answer_key:answer,p_explanation:questionExplanation.trim(),p_accepted_answers:[]
    })
    if(keyError){await supabase.from('studyspace_book_chapter_questions').delete().eq('id',question.id);setError(keyError.message);setBusy(false);return}
    const {error:publishError}=await supabase.from('studyspace_book_chapter_questions').update({status:'published',updated_at:new Date().toISOString()}).eq('id',question.id)
    if(publishError){setError(publishError.message);setBusy(false);return}
    setNotice('Comprehension activity saved. Its answer key is private and the question is available only with the published, age-appropriate book.')
    setQuestionPrompt('');setQuestionOptionsText('');setQuestionAnswer('');setQuestionExplanation('')
    await loadBooks(activeId)
    setBusy(false)
  }

  async function changeStatus(status: BookStatus, targetId = activeId) {
    if (!supabase || !targetId) return
    const targetBook = books.find(book => book.id === targetId)
    if (!targetBook) { setError('Refresh the library and try again.'); return }
    if (status === 'published' && targetBook.status !== 'approved') {
      setError('A book must be approved before it can be published.'); return
    }
    if (status === 'approved' || status === 'published') {
      const missingScopes = (['manuscript','assessment'] as const)
        .filter(scope => latestBookReview(targetBook,scope)?.recommendation !== 'approve')
      if (missingScopes.length) {
        setError('Formal educator approval is required for both the complete manuscript and the 60-question assessment set. Missing or non-approved review(s): ' + missingScopes.join(', ') + '. Record the verified educator’s seven-criterion review and evidence in Book Editorial Review first.')
        return
      }
    }
    if ((status === 'approved' || status === 'published') && targetBook.language === 'siSwati' && targetBook.language_review_status !== 'approved') {
      setError('siSwati manuscripts require an independent language review before publication or approval.'); return
    }
    if (['in_review', 'approved', 'published'].includes(status)) {
      const manuscriptChapters = targetBook.studyspace_book_chapters || []
      const manuscriptWords = manuscriptChapters.reduce((sum, chapter) => sum + countWords(chapter.body), 0)
      const shortChapters = manuscriptChapters.filter(chapter => countWords(chapter.body) < 3000).length
      if (manuscriptChapters.length < 10 || shortChapters > 0 || manuscriptWords < 30000) {
        setError('This manuscript is not ready for review. It needs at least 10 chapters, at least 3,000 words in every chapter and 30,000 words overall (at least 4 A4 pages per chapter). Current: ' + manuscriptChapters.length + ' chapters, ' + manuscriptWords.toLocaleString() + ' words, ' + shortChapters + ' short chapters.')
        return
      }
    }
    setBusy(true); setError(''); setNotice('')
    const { data: auth } = await supabase.auth.getUser()
    const now = new Date().toISOString()
    const patch: Record<string, unknown> = { status, updated_at: now }
    if (status === 'approved') { patch.reviewed_by = auth.user?.id; patch.reviewed_at = now }
    if (status === 'published') patch.published_at = now
    const { error: statusError } = await supabase.from('studyspace_books').update(patch).eq('id', targetId)
    if (statusError) setError(statusError.message)
    else { setNotice('“' + targetBook.title + '” ' + (status === 'approved' ? 'approved' : 'status changed to ' + status.replace('_', ' ')) + '.'); await loadBooks(targetId) }
    setBusy(false)
  }

  return <div className="subpage">
    <div className="welcome-row"><div><div className="eyebrow"><BookOpen size={14}/> ORIGINAL LITERATURE</div><h1>Reading library.</h1><p className="page-subtitle">Create, edit, review and publish original Study Space manuscripts. Published chapters are delivered according to each learner’s education level and grade.</p></div><button className="primary-button" onClick={() => { setActiveId(''); setDraft(blank()); setChapters([]); setSelectedQuestionChapterId(''); setRevisions([]); setExpandedRevision(null); setChapterNumber(1); setChapterTitle(''); setChapterBody('') }}><Plus size={15}/> New book</button></div>
    {notice && <p className="inline-message" role="status">{notice}</p>}
    {error && <p className="inline-message error-message" role="alert">{error}</p>}
    <section className="panel story-generator-panel" aria-labelledby="story-generator-title">
      <div className="panel-heading"><div><h2 id="story-generator-title">Generate an original manuscript</h2><p>Build a story with chapter glossaries and comprehension questions.</p></div><Sparkles size={19}/></div>
      <div className="story-collection-progress"><span>Long novels {books.filter(book=>book.collection_type==='long_novel').length}/50</span><span>Short novels {books.filter(book=>book.collection_type==='short_novel').length}/20</span><span>Children’s stories {books.filter(book=>book.collection_type==='children_story').length}/30</span></div><p className="page-subtitle">Gemini Free Tier only — this workflow will not switch to a paid provider. Every result is saved as a draft. siSwati manuscripts require a recorded language review before approval.</p>
      <div className="studio-form-grid">
        <label className="studio-field">Collection type<select value={storyBrief.collection_type} onChange={e=>{const value=e.target.value as StoryBrief['collection_type'];setStoryBrief(current=>({...current,collection_type:value,age_min:value==='children_story'?9:13,age_max:value==='children_story'?12:18,education_level:value==='children_story'?'Primary':'Secondary High',genre:value==='children_story'?"Children's adventure":current.genre}))}}><option value="long_novel">Long novel · 20 chapters</option><option value="short_novel">Short novel · 15 chapters</option><option value="children_story">Children's story · 13 chapters</option></select></label>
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
    <ReadingLibraryBatchCompleter />
    <ReadingRoomBulkImporter />
    <section className="panel" aria-labelledby="review-queue-heading">
      <div className="panel-heading"><div><h2 id="review-queue-heading">Needs review</h2><p>{books.filter(book => book.status === 'in_review').length} manuscript(s) waiting for approval</p></div><ShieldCheck size={18}/></div>
      {loading ? <p className="draft-empty">Loading review queue…</p> : books.some(book => book.status === 'in_review') ? <div className="saved-draft-list">
        {books.filter(book => book.status === 'in_review').map(book => {
          const chapterCount = book.studyspace_book_chapters?.length || 0
          const languageReady = book.language !== 'siSwati' || book.language_review_status === 'approved'
          const formalReviewsReady = bookHasFormalApprovals(book)
          return <div className="saved-draft" key={book.id}>
            <div><strong>{book.title}</strong><small>{book.author} · {book.language} · {book.genre}</small><small>{chapterCount} chapter(s) · Ages {book.age_min}–{book.age_max} · {book.reading_length}</small><small>{bookReviewSummary(book)}</small>{book.language === 'siSwati' && <small>Independent language review: {book.language_review_status.replace('_',' ')}</small>}</div>
            <div className="studio-actions">
              <button type="button" className="secondary-button" onClick={() => selectBook(book)}>Review details</button>
              <button type="button" className="primary-button" onClick={() => void changeStatus('approved', book.id)} disabled={busy || !languageReady || !formalReviewsReady} title={!languageReady ? 'Independent siSwati review must be approved first' : !formalReviewsReady ? 'Both formal educator reviews must recommend approval' : 'Approve this manuscript'}><Check size={15}/> Approve</button>
            </div>
          </div>
        })}
      </div> : <p className="draft-empty">You’re all caught up. New manuscripts submitted for review will appear here.</p>}
    </section>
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
          <label className="studio-field">Language<select value={draft.language} onChange={e=>{const value=e.target.value as Draft['language'];update('language',value);update('language_review_status',value==='siSwati'?'pending':'not_required')}}><option>English</option><option>siSwati</option></select></label>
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
          {draft.language==='siSwati'&&<div className="studio-field studio-field-wide"><strong>Independent siSwati review required</strong><p className="page-subtitle">This manuscript remains unpublished until its language review is recorded as approved. Current status: {draft.language_review_status.replace('_',' ')}.</p><label className="studio-field">Reviewer name<input value={draft.language_reviewer_name || ''} onChange={e=>update('language_reviewer_name',e.target.value)} maxLength={120}/></label><label className="studio-field">Language review notes<textarea rows={2} value={draft.language_review_notes} onChange={e=>update('language_review_notes',e.target.value)} maxLength={3000}/></label><button type="button" className="secondary-button" onClick={()=>void approveLanguageReview()} disabled={busy || !String(draft.language_reviewer_name || '').trim()}><Check size={15}/> Record language review approval</button></div>}
        </div>
        <div className="studio-actions"><button className="primary-button" onClick={()=>void saveBook()} disabled={busy}><Save size={15}/>{busy?'Saving…':'Save manuscript details'}</button></div>
        {activeBook && <><div className="settings-divider"/><div className="panel-heading"><div><h2>Chapters</h2><p>{chapters.length} / {activeBook.reading_length === 'long' ? 20 : activeBook.reading_length === 'medium' ? 15 : 13} planned chapters · {chapters.reduce((sum, chapter) => sum + countWords(chapter.body), 0).toLocaleString()} / 30,000 words · Manuscript v{activeBook.version}</p><p className="page-subtitle">{chapters.some(chapter => countWords(chapter.body) < 3000) ? 'Expand every chapter to at least 3,000 words before review.' : 'All saved chapters meet the 3,000-word minimum chapter length.'} Publication requires 50+ reader pages and editorial approval.</p></div><button type="button" className="secondary-button" onClick={()=>void generateChapter()} disabled={busy || generatingStory || activeBook.status !== "draft"}><Sparkles size={15}/>{chapters.some(chapter => countWords(chapter.body) < 3000) ? 'Expand next short chapter' : 'Generate next chapter'}</button><button type="button" className="secondary-button" onClick={startNewChapter} aria-label="Add a new chapter"><Plus size={15}/> New chapter</button></div>
          <div className="studio-form-grid"><label className="studio-field">Chapter number<input type="number" min="1" max="300" value={chapterNumber} onChange={e=>setChapterNumber(Number(e.target.value))}/></label><label className="studio-field">Chapter title<input value={chapterTitle} onChange={e=>setChapterTitle(e.target.value)} maxLength={180}/></label><label className="studio-field studio-field-wide">Chapter manuscript<textarea rows={14} value={chapterBody} onChange={e=>setChapterBody(e.target.value)} placeholder="Write the complete chapter here. Keep the narrative original, coherent and age-appropriate."/></label><label className="studio-field studio-field-wide">Chapter glossary (one entry per line: word | meaning)<textarea rows={4} value={glossaryText} onChange={e=>setGlossaryText(e.target.value)} placeholder={"resilient | able to recover after difficulty\nconserve | use carefully and avoid waste"}/></label></div>
          <div className="studio-actions"><button className="primary-button" onClick={()=>void saveChapter()} disabled={busy}><Save size={15}/> Save chapter · {countWords(chapterBody)} words</button></div>
          <div className="saved-draft-list">{chapters.map(chapter=><button type="button" className="saved-draft" key={chapter.chapter_number} onClick={()=>{setChapterNumber(chapter.chapter_number);setSelectedQuestionChapterId(chapter.id || '');setChapterTitle(chapter.title);setChapterBody(chapter.body);setGlossaryText((chapter.glossary||[]).map(item=>item.term+' | '+item.definition).join('\n'));setQuestionPrompt('');setQuestionOptionsText('');setQuestionAnswer('');setQuestionExplanation('')}}><div><strong>Chapter {chapter.chapter_number}: {chapter.title}</strong><small>{chapter.word_count} words · v{chapter.version||1}</small></div><Eye size={15}/></button>)}</div>
          {selectedQuestionChapterId && <BookChapterQuestionsManager chapterId={selectedQuestionChapterId} language={activeBook.language}/>}
          <div className="settings-divider"/><div className="panel-heading"><div><h2>Chapter comprehension</h2><p>{(chapters.find(item=>item.chapter_number===chapterNumber)?.studyspace_book_chapter_questions||[]).length} question(s) on this saved chapter. Answer keys remain private.</p></div><ShieldCheck size={18}/></div>
          {chapters.find(item=>item.chapter_number===chapterNumber)?.id?<><div className="studio-form-grid">
            <label className="studio-field studio-field-wide">Question<input value={questionPrompt} onChange={e=>setQuestionPrompt(e.target.value)} maxLength={2000} placeholder="Ask a precise literal, inferential or evaluative question"/></label>
            <label className="studio-field">Question type<select value={questionType} onChange={e=>setQuestionType(e.target.value)}><option value="multiple_choice">Multiple choice</option><option value="short_answer">Short answer</option><option value="true_false">True / false</option><option value="fill_blank">Fill in the blank</option><option value="matching">Matching</option></select></label>
            <label className="studio-field">Skill<select value={questionSkill} onChange={e=>setQuestionSkill(e.target.value)}><option value="literal">Literal comprehension</option><option value="inferential">Inference</option><option value="vocabulary">Vocabulary</option><option value="critical_thinking">Critical thinking</option><option value="grammar">Grammar</option><option value="sequence">Sequence</option></select></label>
            <label className="studio-field">Difficulty<select value={questionDifficulty} onChange={e=>setQuestionDifficulty(e.target.value)}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>
            <label className="studio-field">Language<select value={questionLanguage} onChange={e=>setQuestionLanguage(e.target.value as 'English'|'siSwati')}><option>English</option><option>siSwati</option></select></label>
            <label className="studio-field studio-field-wide">Options (one per line; required for multiple choice)<textarea rows={3} value={questionOptionsText} onChange={e=>setQuestionOptionsText(e.target.value)} placeholder={"The main character's motivation\nThe setting of the story\nThe lesson learned"}/></label>
            <label className="studio-field">Correct answer<input value={questionAnswer} onChange={e=>setQuestionAnswer(e.target.value)} maxLength={500}/></label>
            <label className="studio-field studio-field-wide">Explanation<textarea rows={2} value={questionExplanation} onChange={e=>setQuestionExplanation(e.target.value)} maxLength={2000}/></label>
          </div><div className="studio-actions"><button className="primary-button" onClick={()=>void saveChapterQuestion()} disabled={busy}><Save size={15}/>{busy?'Saving…':'Save question and private answer key'}</button></div></>:<p className="draft-empty">Save this chapter first, then attach its vocabulary and comprehension activities.</p>}
          <div className="saved-draft-list">{(chapters.find(item=>item.chapter_number===chapterNumber)?.studyspace_book_chapter_questions||[]).map(question=><div className="saved-draft" key={question.id}><div><strong>{question.prompt}</strong><small>{question.question_type.replace('_',' ')} · {question.skill.replace('_',' ')} · {question.status}</small></div><ShieldCheck size={15}/></div>)}</div>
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
