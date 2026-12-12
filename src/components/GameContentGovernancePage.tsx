import { useCallback, useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { AlertCircle, CheckCircle2, ClipboardCheck, RefreshCw, ShieldCheck } from 'lucide-react'
import { supabase } from '../lib/supabase'
import './game-content-governance.css'

type Question = {
  id: string
  game_key: string
  challenge: Record<string, unknown>
  subject: string
  skill: string
  difficulty: string
  min_age: number
  max_age: number
  source_reference: string
  approval_status: string
  is_active: boolean
  created_at: string
}
type Reviewer = {
  id: string
  full_name: string
  email: string
  affiliation: string
  professional_title: string
  subjects: string[]
  age_ranges: string[]
  minimum_age: number
  maximum_age: number
  verification_notes: string
  status: 'pending' | 'verified' | 'suspended'
}
type AuditEvent = { id:number; action:string; details:Record<string,unknown>; actor_id:string|null; created_at:string; question_id:string|null }
type Review = {
  id: string
  question_id: string
  reviewer_id: string
  reviewer_name_snapshot: string
  subject: string
  minimum_age: number
  maximum_age: number
  recommendation: 'approve' | 'revise' | 'reject'
  corrections: string
  review_evidence_reference: string
  reviewed_at: string
}

const gameOptions = [
  ['mental_math_sprint', 'Mental Math Sprint'], ['target_24', 'Target 24'],
  ['number_sequence_runner', 'Number Sequence Runner'], ['grid_match', 'Grid Match'],
  ['the_rescue', 'The Rescue'], ['word_snap', 'Word Snap'], ['context_clues', 'Context Clues'],
  ['spelling_bee', 'Spelling Bee'], ['time_anchor', 'Time Anchor'], ['who_am_i', 'Who Am I?'],
  ['memory_match', 'Memory Match'], ['science_sorter', 'Science Sorter'],
]
const fieldStyle: CSSProperties = { width: '100%', padding: '11px 12px', borderRadius: 12, border: '1px solid var(--border, #d7dce5)', background: 'var(--surface, #fff)', color: 'var(--text, #172033)', font: 'inherit' }
const buttonStyle: CSSProperties = { border: 0, borderRadius: 12, padding: '10px 14px', fontWeight: 700, cursor: 'pointer', background: 'var(--accent, #2457d6)', color: '#fff' }

export default function GameContentGovernancePage() {
  const [questions, setQuestions] = useState<Question[]>([])
  const [reviewers, setReviewers] = useState<Reviewer[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selectedQuestion, setSelectedQuestion] = useState('')
  const [selectedReviewer, setSelectedReviewer] = useState('')
  const [recommendation, setRecommendation] = useState<'approve'|'revise'|'reject'>('revise')
  const [reviewNotes, setReviewNotes] = useState('')
  const [reviewEvidence, setReviewEvidence] = useState('')
  const [reviewFields, setReviewFields] = useState({ factual_accuracy:'', clarity_and_ambiguity:'', language_and_grammar:'', age_appropriateness:'', difficulty_fit:'', source_quality:'', accessibility:'' })
  const [reviewerForm, setReviewerForm] = useState({ full_name:'', email:'', affiliation:'', professional_title:'', subjects:'Mathematics, English, General Science', age_ranges:'9-17', minimum_age:'9', maximum_age:'17', verification_notes:'' })
  const [questionForm, setQuestionForm] = useState({ game_key:'mental_math_sprint', subject:'Mathematics', skill:'', difficulty:'developing', min_age:'9', max_age:'17', source_reference:'', challenge:'{"prompt":"","instruction":"Answer the question."}', answer_key:'' })

  const load = useCallback(async () => {
    if (!supabase) { setError('Supabase is not configured.'); setLoading(false); return }
    setLoading(true); setError('')
    try {
      const [q, r, v, a] = await Promise.all([
        supabase.from('studyspace_game_questions').select('id,game_key,challenge,subject,skill,difficulty,min_age,max_age,source_reference,approval_status,is_active,created_at').order('created_at',{ascending:false}),
        supabase.from('studyspace_educator_reviewers').select('id,full_name,email,affiliation,professional_title,subjects,age_ranges,minimum_age,maximum_age,verification_notes,status').order('created_at',{ascending:false}),
        supabase.from('studyspace_game_content_reviews').select('id,question_id,reviewer_id,reviewer_name_snapshot,subject,minimum_age,maximum_age,recommendation,corrections,review_evidence_reference,reviewed_at').order('reviewed_at',{ascending:false}),
        supabase.from('studyspace_game_content_audit').select('id,action,details,actor_id,created_at,question_id').order('created_at',{ascending:false}).limit(50),
      ])
      const failed = q.error || r.error || v.error || a.error
      if (failed) throw new Error(failed.message)
      setQuestions((q.data || []) as Question[])
      setReviewers((r.data || []) as Reviewer[])
      setReviews((v.data || []) as Review[])
      setAuditEvents((a.data || []) as AuditEvent[])
      setSelectedQuestion(current => current || q.data?.[0]?.id || '')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The game governance workspace could not be loaded.')
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { void load() }, [load])
  const chosenQuestion = useMemo(() => questions.find(q => q.id === selectedQuestion), [questions, selectedQuestion])
  const chosenReviewer = useMemo(() => reviewers.find(r => r.id === selectedReviewer), [reviewers, selectedReviewer])
  const approvedCount = questions.filter(q => q.approval_status === 'approved' && q.is_active).length

  useEffect(() => {
    if (!chosenQuestion || !['draft','changes_requested'].includes(chosenQuestion.approval_status)) return
    setQuestionForm(current => ({
      ...current, game_key:chosenQuestion.game_key, subject:chosenQuestion.subject,
      skill:chosenQuestion.skill, difficulty:chosenQuestion.difficulty,
      min_age:String(chosenQuestion.min_age), max_age:String(chosenQuestion.max_age),
      source_reference:chosenQuestion.source_reference,
      challenge:JSON.stringify(chosenQuestion.challenge,null,2), answer_key:'',
    }))
  }, [chosenQuestion, selectedQuestion])

  const createQuestion = async () => {
    if (!supabase) return
    setBusy(true); setError(''); setNotice('')
    try {
      const challenge = JSON.parse(questionForm.challenge) as Record<string, unknown>
      const answerKey = JSON.parse(questionForm.answer_key) as unknown
      if (!questionForm.skill.trim() || !questionForm.source_reference.trim()) throw new Error('Skill and source/reference are required.')
      const { data, error: insertError } = await supabase.from('studyspace_game_questions').insert({
        game_key: questionForm.game_key, challenge, max_points:100, min_age:Number(questionForm.min_age),
        max_age:Number(questionForm.max_age), source_reference:questionForm.source_reference.trim(),
        subject:questionForm.subject, skill:questionForm.skill.trim(), difficulty:questionForm.difficulty,
      }).select('id').single()
      if (insertError) throw insertError
      const { error: keyError } = await supabase.rpc('save_studyspace_game_answer_key', { p_question_id:data.id, p_answer_key:answerKey })
      setQuestionForm(current => ({...current, answer_key:''}))
      if (keyError) throw new Error('Question saved as a draft, but its private answer key was not saved: '+keyError.message)
      setNotice('Draft question and private answer key saved. The key was not returned to the page; submit the item for educator review next.')
      setSelectedQuestion(data.id)
      await load()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The question could not be saved.')
    } finally { setBusy(false) }
  }

  const updateQuestion = async () => {
    if (!supabase || !chosenQuestion) return
    if (!['draft','changes_requested'].includes(chosenQuestion.approval_status)) {
      setError('Only draft or changes-requested questions can be edited.')
      return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      const challenge = JSON.parse(questionForm.challenge) as Record<string, unknown>
      const answerKey = JSON.parse(questionForm.answer_key) as unknown
      const { error: updateError } = await supabase.from('studyspace_game_questions').update({
        game_key:questionForm.game_key, challenge, subject:questionForm.subject,
        skill:questionForm.skill.trim(), difficulty:questionForm.difficulty,
        min_age:Number(questionForm.min_age), max_age:Number(questionForm.max_age),
        source_reference:questionForm.source_reference.trim(),
      }).eq('id',chosenQuestion.id)
      if (updateError) throw updateError
      const { error:keyError } = await supabase.rpc('save_studyspace_game_answer_key',{p_question_id:chosenQuestion.id,p_answer_key:answerKey})
      setQuestionForm(current=>({...current,answer_key:''}))
      if (keyError) throw new Error('Question edits were saved, but the private answer key was not updated: '+keyError.message)
      setNotice('Question revision and private answer key saved. It remains unavailable to students until a new educator review is recorded.')
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'The question revision could not be saved.') }
    finally { setBusy(false) }
  }

  const createReviewer = async () => {
    if (!supabase) return
    setBusy(true); setError(''); setNotice('')
    try {
      const { data, error: insertError } = await supabase.from('studyspace_educator_reviewers').insert({
        full_name:reviewerForm.full_name.trim(), email:reviewerForm.email.trim().toLowerCase(),
        affiliation:reviewerForm.affiliation.trim(), professional_title:reviewerForm.professional_title.trim(),
        subjects:reviewerForm.subjects.split(',').map(x=>x.trim()).filter(Boolean),
        age_ranges:reviewerForm.age_ranges.split(',').map(x=>x.trim()).filter(Boolean), minimum_age:Number(reviewerForm.minimum_age), maximum_age:Number(reviewerForm.maximum_age), verification_notes:reviewerForm.verification_notes.trim(),
      }).select('id').single()
      if (insertError) throw insertError
      setNotice('Educator record created as pending verification. Confirm credentials and affiliation before marking the reviewer verified.')
      setReviewerForm({full_name:'',email:'',affiliation:'',professional_title:'',subjects:'Mathematics, English, General Science',age_ranges:'9-17',minimum_age:'9',maximum_age:'17',verification_notes:''})
      setSelectedReviewer(data.id)
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'The educator record could not be saved.') }
    finally { setBusy(false) }
  }

  const verifyReviewer = async (reviewer: Reviewer) => {
    if (!supabase) return
    setBusy(true); setError(''); setNotice('')
    try {
      if (!reviewer.verification_notes.trim()) throw new Error('Add credential and affiliation verification evidence before verifying this educator.')
      const { error: verifyError } = await supabase.rpc('verify_studyspace_educator_reviewer', {
        p_reviewer_id:reviewer.id, p_verification_notes:reviewer.verification_notes.trim(),
      })
      if (verifyError) throw verifyError
      setNotice('Educator marked verified. This records the Monitor administrator’s verification; it does not imply institutional endorsement.')
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'The educator could not be verified.') }
    finally { setBusy(false) }
  }

  const submitReview = async () => {
    if (!supabase || !chosenQuestion || !chosenReviewer) return
    setBusy(true); setError(''); setNotice('')
    try {
      if (chosenReviewer.status !== 'verified') throw new Error('Only a verified educator can be recorded as a reviewer.')
      if (['rejected','retired'].includes(chosenQuestion.approval_status)) throw new Error('Rejected or retired questions cannot be resubmitted. Create a new question instead.')
      if (!reviewNotes.trim()) throw new Error('Add the educator’s corrections or a clear note explaining the recommendation.')
      if (!reviewEvidence.trim()) throw new Error('Record the review evidence reference, such as the signed review date or correspondence reference.')
      if (Object.values(reviewFields).some(value => !value.trim())) throw new Error('Complete every review criterion before recording a decision.')
      const { error: submissionError } = await supabase.rpc('submit_studyspace_game_question_for_review',{
        p_question_id:chosenQuestion.id,
      })
      if (submissionError) throw new Error('The question could not enter the educator review queue: '+submissionError.message)
      setQuestions(current=>current.map(q=>q.id===chosenQuestion.id?{...q,approval_status:'in_review',is_active:false}:q))
      const { data, error: reviewError } = await supabase.from('studyspace_game_content_reviews').insert({
        question_id:chosenQuestion.id, reviewer_id:chosenReviewer.id, reviewer_name_snapshot:chosenReviewer.full_name,
        subject:chosenQuestion.subject, minimum_age:chosenQuestion.min_age, maximum_age:chosenQuestion.max_age,
        ...reviewFields, corrections:reviewNotes.trim(), review_evidence_reference:reviewEvidence.trim(), recommendation,
      }).select('id').single()
      if (reviewError) throw reviewError
      if (recommendation === 'approve') {
        const { error: approveError } = await supabase.rpc('approve_studyspace_game_question',{p_question_id:chosenQuestion.id,p_review_id:data.id})
        if (approveError) throw new Error('Review was recorded, but publication was blocked: '+approveError.message)
        setNotice('Educator approval recorded and the question published. It can now be issued through the server-scored catalogue.')
      } else {
        const nextStatus = recommendation === 'reject' ? 'rejected' : 'changes_requested'
        const { error: decisionError } = await supabase.rpc('set_studyspace_game_question_review_outcome', {
          p_question_id:chosenQuestion.id, p_outcome:nextStatus,
        })
        if (decisionError) throw decisionError
        setNotice(recommendation === 'reject' ? 'Question rejected and kept out of the student catalogue.' : 'Changes requested. The question remains unavailable to students until corrected and reviewed again.')
      }
      setReviewNotes('')
      setReviewEvidence('')
      setReviewFields({ factual_accuracy:'', clarity_and_ambiguity:'', language_and_grammar:'', age_appropriateness:'', difficulty_fit:'', source_quality:'', accessibility:'' })
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'The review decision could not be saved.') }
    finally { setBusy(false) }
  }

  const retireQuestion = async () => {
    if (!supabase || !chosenQuestion) return
    setBusy(true); setError(''); setNotice('')
    try {
      const { error: updateError } = await supabase.rpc('retire_studyspace_game_question',{p_question_id:chosenQuestion.id})
      if (updateError) throw updateError
      setNotice('Question retired. It will not be issued to students.')
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'The question could not be retired.') }
    finally { setBusy(false) }
  }

  const input = (label:string, value:string, onChange:(value:string)=>void, placeholder='') => (
    <label className="game-governance-field"><span>{label}</span><input style={fieldStyle} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/></label>
  )
  const textarea = (label:string, value:string, onChange:(value:string)=>void, placeholder='') => (
    <label className="game-governance-field"><span>{label}</span><textarea style={{...fieldStyle,minHeight:88,resize:'vertical'}} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/></label>
  )

  return <section className="game-governance">
    <header className="game-governance-header">
      <div><span className="game-governance-eyebrow">ACADEMIC GOVERNANCE</span><h1>Game content & educator review</h1><p>Control question quality, reviewer credentials and publication. Student scoring reads answer keys only on the server.</p></div>
      <div className="game-governance-metric"><strong>{approvedCount}</strong><span>approved & active</span></div>
    </header>
    <section className="game-governance-card" style={{border:'1px solid var(--border, #d7dce5)'}}>
      <h2>Educator reviewer application</h2>
      <p>Invite an educator to submit their own professional profile, qualifications, subject expertise, age range and verification evidence. Applications are not automatically verified; the Founder checks credentials before adding the educator to the verified reviewer register.</p>
      <div className="game-governance-actions">
        <a href={window.location.origin + '/educator-application.html'} target="_blank" rel="noreferrer" style={{...buttonStyle,textDecoration:'none'}}>Open public application form ↗</a>
        <button type="button" className="game-governance-secondary" onClick={()=>{void navigator.clipboard.writeText(window.location.origin + '/educator-application.html');setNotice('Educator application link copied.');}}>Copy application link</button>
      </div>
      <p className="game-governance-empty">The educator submits the form by email. The Founder then verifies qualifications and records the pending reviewer in this workspace. Do not mark credentials verified until supporting evidence has been checked.</p>
    </section>
    {error && <div className="game-governance-alert error"><AlertCircle size={18}/>{error}</div>}
    {notice && <div className="game-governance-alert success"><CheckCircle2 size={18}/>{notice}</div>}
    <div className="game-governance-toolbar"><span>{questions.length} questions · {reviewers.length} educators · {reviews.length} reviews</span><button style={buttonStyle} onClick={()=>void load()} disabled={loading||busy}><RefreshCw size={15}/> Refresh</button></div>
    {!loading && (questions.length === 0 || reviewers.length === 0) && <section className="game-governance-card" style={{border:'1px solid var(--border, #d7dce5)',background:'var(--surface, #fff)'}}>
      <h2>Set up the review pipeline before scored games can unlock</h2>
      <p>{questions.length === 0 ? 'There are currently no game question drafts in the database.' : 'Question drafts exist, but there are no question records ready for review.'} {reviewers.length === 0 ? 'There are currently no educator reviewers registered or verified.' : 'Educator reviewers are listed below; only verified reviewers can be selected.'}</p>
      <ol>
        <li><strong>Register an educator:</strong> enter their real name, professional email, institution, title, subject expertise and age range in the Educator register.</li>
        <li><strong>Verify credentials:</strong> check qualifications and affiliation, record the evidence, then use Verify. Do not verify an unconfirmed identity.</li>
        <li><strong>Create question content:</strong> save the student-facing prompt separately from its private answer key and cite its source.</li>
        <li><strong>Record the educator review:</strong> select the question and verified educator, complete every quality criterion and attach the review evidence. Only an approved decision can publish the question.</li>
      </ol>
      <p><strong>Governance note:</strong> this current Monitor form records a review supplied by an educator and entered by the Founder. It is not yet an educator self-service login or independent assignment portal. A dedicated reviewer workspace with direct educator authentication and assignment tracking is still required for end-to-end independent review.</p>
    </section>}
    {loading ? <p className="game-governance-empty">Loading secure content records…</p> : <>
      <div className="game-governance-grid">
        <section className="game-governance-card">
          <h2>1. Create a question draft</h2>
          <p>Prompts and metadata are visible only to authorised Monitor administrators. The answer is sent to a restricted server function and is never read back.</p>
          <label className="game-governance-field"><span>Game</span><select style={fieldStyle} value={questionForm.game_key} onChange={e=>setQuestionForm(x=>({...x,game_key:e.target.value}))}>{gameOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
          <div className="game-governance-two">{input('Subject',questionForm.subject,v=>setQuestionForm(x=>({...x,subject:v})))}{input('Skill',questionForm.skill,v=>setQuestionForm(x=>({...x,skill:v})))}</div>
          <div className="game-governance-two">
            <label className="game-governance-field"><span>Difficulty</span><select style={fieldStyle} value={questionForm.difficulty} onChange={e=>setQuestionForm(x=>({...x,difficulty:e.target.value}))}><option value="foundation">Foundation</option><option value="developing">Developing</option><option value="proficient">Proficient</option><option value="advanced">Advanced</option></select></label>
            {input('Minimum age',questionForm.min_age,v=>setQuestionForm(x=>({...x,min_age:v})))}
            {input('Maximum age',questionForm.max_age,v=>setQuestionForm(x=>({...x,max_age:v})))}
          </div>
          {textarea('Question prompt JSON',questionForm.challenge,v=>setQuestionForm(x=>({...x,challenge:v})),'{"prompt":"..."}')}
          {textarea('Expected answer JSON — sent once, never displayed again',questionForm.answer_key,v=>setQuestionForm(x=>({...x,answer_key:v})),'Example: "42" or {"A":"1"}')}
          {input('Source / reference',questionForm.source_reference,v=>setQuestionForm(x=>({...x,source_reference:v})),'Original work or cited source')}
          <button style={buttonStyle} disabled={busy} onClick={()=>void createQuestion()}>Save draft & private key</button>
          {chosenQuestion && ['draft','changes_requested'].includes(chosenQuestion.approval_status) && <button className="game-governance-secondary" disabled={busy} onClick={()=>void updateQuestion()}>Update selected draft</button>}
        </section>

        <section className="game-governance-card">
          <h2>2. Educator register</h2>
          <p>Record reviewer identity, affiliation, subject expertise and age-range experience. Verify credentials before accepting a review.</p>
          {input('Full name',reviewerForm.full_name,v=>setReviewerForm(x=>({...x,full_name:v})))}
          {input('Professional email',reviewerForm.email,v=>setReviewerForm(x=>({...x,email:v})))}
          {input('School / institution',reviewerForm.affiliation,v=>setReviewerForm(x=>({...x,affiliation:v})))}
          {input('Professional title',reviewerForm.professional_title,v=>setReviewerForm(x=>({...x,professional_title:v})))}
          {input('Subjects (comma-separated)',reviewerForm.subjects,v=>setReviewerForm(x=>({...x,subjects:v})))}
          {input('Age ranges (comma-separated)',reviewerForm.age_ranges,v=>setReviewerForm(x=>({...x,age_ranges:v})))}
          <div className="game-governance-two">{input('Minimum learner age',reviewerForm.minimum_age,v=>setReviewerForm(x=>({...x,minimum_age:v})))}{input('Maximum learner age',reviewerForm.maximum_age,v=>setReviewerForm(x=>({...x,maximum_age:v})))}</div>
          {textarea('Credential / affiliation verification evidence',reviewerForm.verification_notes,v=>setReviewerForm(x=>({...x,verification_notes:v})),'Record qualification check, institution confirmation and date before verification.')}
          <button style={buttonStyle} disabled={busy} onClick={()=>void createReviewer()}>Add educator</button>
          <div className="game-governance-list">{reviewers.map(reviewer=><div className="game-governance-list-row" key={reviewer.id}><div><strong>{reviewer.full_name}</strong><span>{reviewer.affiliation||reviewer.email} · {reviewer.subjects.join(', ')} · ages {reviewer.minimum_age}–{reviewer.maximum_age}</span><span>Verification evidence: {reviewer.verification_notes||'Not recorded'}</span></div><div><span className={'game-governance-status '+reviewer.status}>{reviewer.status}</span>{reviewer.status==='pending'&&<button className="game-governance-text-button" disabled={busy} onClick={()=>void verifyReviewer(reviewer)}>Verify</button>}</div></div>)}</div>
        </section>
      </div>

      <section className="game-governance-card game-governance-review">
        <h2>3. Review and publication queue</h2>
        <p>Only a verified educator’s explicit approval can publish a question. Revision and rejection decisions keep content out of the student catalogue.</p>
        <div className="game-governance-two">
          <label className="game-governance-field"><span>Question</span><select style={fieldStyle} value={selectedQuestion} onChange={e=>setSelectedQuestion(e.target.value)}><option value="">Select question</option>{questions.map(q=><option key={q.id} value={q.id}>{q.subject} · {q.skill} · {q.game_key} · {q.approval_status}</option>)}</select></label>
          <label className="game-governance-field"><span>Verified educator</span><select style={fieldStyle} value={selectedReviewer} onChange={e=>setSelectedReviewer(e.target.value)}><option value="">Select educator</option>{reviewers.filter(r=>r.status==='verified').map(r=><option key={r.id} value={r.id}>{r.full_name} — {r.subjects.join(', ')}</option>)}</select></label>
        </div>
        {chosenQuestion && <div className="game-governance-prompt"><strong>{chosenQuestion.subject} · {chosenQuestion.skill}</strong><span>{chosenQuestion.game_key} · ages {chosenQuestion.min_age}–{chosenQuestion.max_age} · {chosenQuestion.difficulty}</span><pre>{JSON.stringify(chosenQuestion.challenge,null,2)}</pre><span>Current status: {chosenQuestion.approval_status}</span></div>}
        <div className="game-governance-two">{Object.entries(reviewFields).slice(0,4).map(([key,value])=>input(key.replaceAll('_',' '),value,v=>setReviewFields(x=>({...x,[key]:v}))))}</div>
        <div className="game-governance-two">{Object.entries(reviewFields).slice(4).map(([key,value])=>input(key.replaceAll('_',' '),value,v=>setReviewFields(x=>({...x,[key]:v}))))}</div>
        {textarea('Corrections / reviewer notes',reviewNotes,setReviewNotes,'Record specific corrections, evidence and reasoning')}
        {input('Review evidence reference',reviewEvidence,setReviewEvidence,'Signed review date, correspondence or document reference')}
        <div className="game-governance-two">
          <label className="game-governance-field"><span>Educator recommendation</span><select style={fieldStyle} value={recommendation} onChange={e=>setRecommendation(e.target.value as typeof recommendation)}><option value="approve">Approve</option><option value="revise">Request revisions</option><option value="reject">Reject</option></select></label>
          <div className="game-governance-actions"><button style={buttonStyle} disabled={busy||!chosenQuestion||!chosenReviewer} onClick={()=>void submitReview()}><ClipboardCheck size={15}/> Record review decision</button>{chosenQuestion && <button className="game-governance-danger" disabled={busy} onClick={()=>void retireQuestion()}>Retire question</button>}</div>
        </div>
      </section>

      <section className="game-governance-card">
        <h2>Governance audit trail</h2>
        <p>Recent question, reviewer, approval and private-key events. The audit records never contain answer values.</p>
        {auditEvents.length===0 ? <p className="game-governance-empty">No governance events have been recorded yet.</p> : <div className="game-governance-list">{auditEvents.map(event=><div className="game-governance-list-row" key={event.id}><div><strong>{event.action.replaceAll('_',' ')}</strong><span>{new Date(event.created_at).toLocaleString()} · {event.actor_id ? 'Actor '+event.actor_id.slice(0,8) : 'System event'}</span><span>{event.question_id ? questions.find(q=>q.id===event.question_id)?.skill || 'Question record' : JSON.stringify(event.details)}</span></div><span className="game-governance-status">{event.action.includes('approved')?'published':event.action.includes('answer_key')?'private key':''}</span></div>)}</div>}
      </section>

      <section className="game-governance-card">
        <h2>Review history</h2>
        {reviews.length===0 ? <p className="game-governance-empty">No educator reviews have been recorded yet.</p> : <div className="game-governance-list">{reviews.map(review=><div className="game-governance-list-row" key={review.id}><div><strong>{review.reviewer_name_snapshot} · {review.subject}</strong><span>{questions.find(q=>q.id===review.question_id)?.skill||'Question'} · ages {review.minimum_age}–{review.maximum_age}</span><span>Evidence: {review.review_evidence_reference}</span></div><span className={'game-governance-status '+review.recommendation}>{review.recommendation}</span></div>)}</div>}
      </section>
    </>}
    <footer className="game-governance-footnote"><ShieldCheck size={16}/> Answer keys are not listed, exported or returned to the browser. Publication requires an active MFA-verified Monitor administrator and a verified educator approval.</footer>
  </section>
}
