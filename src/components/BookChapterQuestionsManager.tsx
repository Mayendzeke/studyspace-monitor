import { useCallback, useEffect, useState } from 'react'
import { Check, EyeOff, Plus, Save } from 'lucide-react'
import { supabase } from '../lib/supabase'

type QuestionType = 'multiple_choice' | 'short_answer' | 'true_false' | 'fill_blank' | 'matching'
type Skill = 'literal' | 'inferential' | 'vocabulary' | 'critical_thinking' | 'grammar' | 'sequence'
type Question = {
  id: string; chapter_id: string; question_type: QuestionType; prompt: string; options: unknown[]
  language: 'English' | 'siSwati'; skill: Skill; difficulty: 'easy' | 'medium' | 'hard'
  sort_order: number; status: 'draft' | 'published'; answer_key: unknown
  accepted_answers: unknown[]; explanation: string
}
type Draft = {
  id?: string; question_type: QuestionType; prompt: string; optionsText: string
  skill: Skill; difficulty: 'easy' | 'medium' | 'hard'; answerKeyText: string
  acceptedAnswersText: string; explanation: string; sort_order: number
}
const blank = (language: 'English' | 'siSwati', sortOrder: number): Draft => ({
  question_type: 'multiple_choice', prompt: '', optionsText: language === 'siSwati' ? 'Khetho A\nKhetho B\nKhetho C\nKhetho D' : 'Option A\nOption B\nOption C\nOption D',
  skill: 'literal', difficulty: 'medium', answerKeyText: '"Option A"', acceptedAnswersText: '[]', explanation: '', sort_order: sortOrder,
})
const splitLines = (value: string) => value.split('\n').map(value => value.trim()).filter(Boolean)

export default function BookChapterQuestionsManager({ chapterId, language }: { chapterId: string; language: 'English' | 'siSwati' }) {
  const [questions, setQuestions] = useState<Question[]>([])
  const [draft, setDraft] = useState<Draft>(() => blank(language, 1))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    if (!supabase || !chapterId) return
    const { data, error: loadError } = await supabase.rpc('get_studyspace_book_questions_admin', { p_chapter_id: chapterId })
    if (loadError) { setError(loadError.message); return }
    const rows = (Array.isArray(data) ? data : []) as Question[]
    setQuestions(rows)
    setDraft(current => current.id && rows.some(row => row.id === current.id) ? current : blank(language, rows.length + 1))
  }, [chapterId, language])
  useEffect(() => { setQuestions([]); setDraft(blank(language, 1)); setError(''); setNotice(''); void load() }, [chapterId, language, load])

  function editQuestion(question: Question) {
    setDraft({
      id: question.id, question_type: question.question_type, prompt: question.prompt,
      optionsText: question.question_type === 'matching' ? JSON.stringify(question.options, null, 2) : question.options.map(value => typeof value === 'string' ? value : JSON.stringify(value)).join('\n'),
      skill: question.skill, difficulty: question.difficulty,
      answerKeyText: JSON.stringify(question.answer_key, null, 2),
      acceptedAnswersText: JSON.stringify(question.accepted_answers ?? [], null, 2),
      explanation: question.explanation || '', sort_order: question.sort_order,
    })
    setError(''); setNotice('')
  }

  async function saveQuestion() {
    if (!supabase || !chapterId) return
    if (!draft.prompt.trim()) { setError('Write the comprehension question first.'); return }
    let answerKey: unknown; let acceptedAnswers: unknown; let options: unknown[] = []
    try {
      answerKey = JSON.parse(draft.answerKeyText)
      acceptedAnswers = JSON.parse(draft.acceptedAnswersText)
      if (!Array.isArray(acceptedAnswers)) throw new Error('Accepted answers must be a JSON array.')
      if (draft.question_type === 'matching') {
        const parsed = JSON.parse(draft.optionsText || '[]')
        if (!Array.isArray(parsed)) throw new Error('Matching options must be a JSON array.')
        options = parsed
      } else if (['multiple_choice', 'true_false'].includes(draft.question_type)) {
        options = splitLines(draft.optionsText)
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Check the answer key, accepted answers and options.'); return }
    if (draft.question_type === 'multiple_choice' && options.length < 2) { setError('Multiple-choice questions need at least two options.'); return }
    setBusy(true); setError(''); setNotice('')
    const payload = {
      chapter_id: chapterId, question_type: draft.question_type, prompt: draft.prompt.trim(), options,
      language, skill: draft.skill, difficulty: draft.difficulty, sort_order: draft.sort_order, status: 'draft',
      updated_at: new Date().toISOString(),
    }
    const row = draft.id
      ? await supabase.from('studyspace_book_chapter_questions').update(payload).eq('id', draft.id).select('id').single()
      : await supabase.from('studyspace_book_chapter_questions').insert(payload).select('id').single()
    if (row.error || !row.data) { setError(row.error?.message || 'The question could not be saved.'); setBusy(false); return }
    const { error: keyError } = await supabase.rpc('save_studyspace_book_question_answer_key', {
      p_question_id: row.data.id, p_answer_key: answerKey, p_accepted_answers: acceptedAnswers, p_explanation: draft.explanation.trim(),
    })
    if (keyError) { setError(keyError.message); setBusy(false); await load(); return }
    setNotice('Question and private answer key saved as a draft.'); await load(); setDraft(blank(language, questions.length + 2)); setBusy(false)
  }

  async function setQuestionStatus(question: Question, status: 'draft' | 'published') {
    if (!supabase) return
    setBusy(true); setError(''); setNotice('')
    const { error: updateError } = await supabase.from('studyspace_book_chapter_questions')
      .update({ status, updated_at: new Date().toISOString() }).eq('id', question.id)
    if (updateError) setError(updateError.message)
    else { setNotice(status === 'published' ? 'Question published. It becomes visible when its book is published.' : 'Question unpublished.'); await load() }
    setBusy(false)
  }

  async function publishReviewedSet() {
    if (!supabase) return
    const pending = questions.filter(question => question.status === 'draft')
    if (questions.length < 6) { setError('Add at least six questions before publishing the chapter set.'); return }
    if (pending.length === 0) { setNotice('All chapter questions are already published.'); return }
    setBusy(true); setError(''); setNotice('')
    const { error: updateError } = await supabase.from('studyspace_book_chapter_questions')
      .update({ status: 'published', updated_at: new Date().toISOString() })
      .eq('chapter_id', chapterId).eq('status', 'draft')
    if (updateError) setError(updateError.message)
    else { setNotice(`${pending.length} question(s) published together. The book remains unavailable until its own review and publication checks pass.`); await load() }
    setBusy(false)
  }

  return <section className="book-question-manager">
    <div className="settings-divider"/>
    <div className="panel-heading"><div><h3>Chapter comprehension & revision</h3><p>{questions.length} question(s) · {questions.filter(question => question.status === 'published').length} published · {language}</p></div><Plus size={18}/></div>
    {notice && <p className="inline-message" role="status">{notice}</p>}
    {error && <p className="inline-message error-message" role="alert">{error}</p>}
    {questions.length >= 6 && questions.some(question => question.status === 'draft') && <div className="studio-actions"><button type="button" className="primary-button" onClick={() => void publishReviewedSet()} disabled={busy}><Check size={15}/>{busy ? 'Publishing…' : 'Publish reviewed chapter questions together'}</button></div>}
    {questions.length > 0 && <div className="saved-draft-list">{questions.map(question => <div className="saved-draft" key={question.id}>
      <div><strong>{question.sort_order}. {question.prompt}</strong><small>{question.question_type.replace('_',' ')} · {question.skill.replace('_',' ')} · {question.difficulty}</small><small className={'status-chip status-' + question.status}>{question.status}</small></div>
      <div className="studio-actions"><button type="button" className="secondary-button" onClick={() => editQuestion(question)}>Edit</button>{question.status === 'published' ? <button type="button" className="secondary-button" onClick={() => void setQuestionStatus(question,'draft')} disabled={busy}><EyeOff size={14}/> Unpublish</button> : <button type="button" className="secondary-button" onClick={() => void setQuestionStatus(question,'published')} disabled={busy}><Check size={14}/> Publish</button>}</div>
    </div>)}</div>}
    <div className="studio-form-grid">
      <label className="studio-field">Question type<select value={draft.question_type} onChange={e=>setDraft(current=>({...current,question_type:e.target.value as QuestionType}))}><option value="multiple_choice">Multiple choice</option><option value="short_answer">Short answer</option><option value="true_false">True / false</option><option value="fill_blank">Fill in the blank</option><option value="matching">Matching</option></select></label>
      <label className="studio-field">Skill<select value={draft.skill} onChange={e=>setDraft(current=>({...current,skill:e.target.value as Skill}))}><option value="literal">Literal comprehension</option><option value="inferential">Inference</option><option value="vocabulary">Vocabulary</option><option value="critical_thinking">Critical thinking</option><option value="grammar">Grammar</option><option value="sequence">Sequence</option></select></label>
      <label className="studio-field">Difficulty<select value={draft.difficulty} onChange={e=>setDraft(current=>({...current,difficulty:e.target.value as Draft['difficulty']}))}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>
      <label className="studio-field">Question order<input type="number" min="0" value={draft.sort_order} onChange={e=>setDraft(current=>({...current,sort_order:Number(e.target.value)}))}/></label>
      <label className="studio-field studio-field-wide">Question<textarea rows={2} value={draft.prompt} onChange={e=>setDraft(current=>({...current,prompt:e.target.value}))} maxLength={2000}/></label>
      {['multiple_choice','true_false','matching'].includes(draft.question_type) && <label className="studio-field studio-field-wide">Options {draft.question_type === 'matching' ? '(JSON array)' : '(one per line)'}<textarea rows={4} value={draft.optionsText} onChange={e=>setDraft(current=>({...current,optionsText:e.target.value}))}/></label>}
      <label className="studio-field studio-field-wide">Private answer key (valid JSON)<textarea rows={2} value={draft.answerKeyText} onChange={e=>setDraft(current=>({...current,answerKeyText:e.target.value}))} placeholder={'"Correct option" or {"item":"match"}'}/></label>
      <label className="studio-field studio-field-wide">Accepted answers (JSON array)<textarea rows={2} value={draft.acceptedAnswersText} onChange={e=>setDraft(current=>({...current,acceptedAnswersText:e.target.value}))} placeholder='["equivalent answer"]'/></label>
      <label className="studio-field studio-field-wide">Explanation / feedback<textarea rows={3} value={draft.explanation} onChange={e=>setDraft(current=>({...current,explanation:e.target.value}))} maxLength={2000}/></label>
    </div>
    <div className="studio-actions"><button type="button" className="primary-button" onClick={()=>void saveQuestion()} disabled={busy}><Save size={15}/>{busy?'Saving…':'Save question & private answer key'}</button><button type="button" className="secondary-button" onClick={()=>setDraft(blank(language,questions.length+1))} disabled={busy}><Plus size={14}/> New question</button></div>
    <p className="draft-empty">Review the questions as a set, then publish them together. You can still edit or unpublish any individual question. Answer keys remain private.</p>
  </section>
}
