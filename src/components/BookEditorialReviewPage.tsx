import { useCallback, useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { RefreshCw, ShieldCheck, ClipboardCheck, AlertCircle, CheckCircle2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import './book-editorial-review.css'

type Book = { id:string; title:string; slug:string; status:string; age_min:number; age_max:number; language:string; studyspace_book_chapters:Array<{id:string;word_count:number}> }
type Reviewer = { id:string; full_name:string; email:string; affiliation:string; professional_title:string; subjects:string[]; minimum_age:number; maximum_age:number; status:string }
type Review = { id:string; book_id:string; reviewer_id:string; reviewer_name_snapshot:string; review_scope:'manuscript'|'assessment'; recommendation:'approve'|'revise'|'reject'; reviewer_notes:string; evidence_reference:string; reviewed_at:string; criteria:Record<string,string> }
type FounderAttestation = { id:string; book_id:string; reviewer_name_snapshot:string; scopes:string[]; recommendation:string; attestation_statement:string; evidence_reference:string; credential_status_at_attestation:string; attested_at:string }

const manuscriptCriteria = [
  ['factual_accuracy','Factual accuracy'],['coherence','Plot and chapter coherence'],['reading_level','Reading level and age fit'],
  ['cultural_suitability','Cultural suitability'],['language_quality','Language and grammar'],['safety_privacy','Safety and privacy'],
  ['manuscript_completeness','Manuscript completeness'],
] as const
const assessmentCriteria = [
  ['answer_accuracy','Answer-key accuracy'],['clarity','Question clarity and ambiguity'],['manuscript_alignment','Alignment with the manuscript'],
  ['distractor_quality','Multiple-choice distractor quality'],['accepted_answers','Short-answer accepted responses'],
  ['difficulty_fit','Skill and difficulty fit'],['explanations','Explanation quality'],
] as const
const inputStyle:CSSProperties={width:'100%',padding:'11px 12px',borderRadius:11,border:'1px solid var(--border,#d7dce5)',background:'var(--surface,#fff)',color:'var(--text,#172033)',font:'inherit'}
const buttonStyle:React.CSSProperties={border:0,borderRadius:11,padding:'11px 15px',fontWeight:750,cursor:'pointer',background:'var(--accent,#2457d6)',color:'#fff',display:'inline-flex',alignItems:'center',gap:8}

export default function BookEditorialReviewPage(){
  const [books,setBooks]=useState<Book[]>([])
  const [reviewers,setReviewers]=useState<Reviewer[]>([])
  const [reviews,setReviews]=useState<Review[]>([])
  const [attestations,setAttestations]=useState<FounderAttestation[]>([])
  const [bookId,setBookId]=useState('')
  const [reviewerId,setReviewerId]=useState('')
  const [scope,setScope]=useState<'manuscript'|'assessment'>('manuscript')
  const [recommendation,setRecommendation]=useState<'approve'|'revise'|'reject'>('revise')
  const [criteria,setCriteria]=useState<Record<string,string>>({})
  const [notes,setNotes]=useState('')
  const [evidence,setEvidence]=useState('')
  const [loading,setLoading]=useState(true)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')

  const load=useCallback(async()=>{
    if(!supabase){setError('Supabase is not configured.');setLoading(false);return}
    setLoading(true);setError('')
    try{
      const [b,r,v,a]=await Promise.all([
        supabase.from('studyspace_books').select('id,title,slug,status,age_min,age_max,language,studyspace_book_chapters(id,word_count)').in('status',['in_review','approved','published']).order('title'),
        supabase.from('studyspace_educator_reviewers').select('id,full_name,email,affiliation,professional_title,subjects,minimum_age,maximum_age,status').eq('status','verified').order('full_name'),
        supabase.from('studyspace_book_editorial_reviews').select('id,book_id,reviewer_id,reviewer_name_snapshot,review_scope,recommendation,reviewer_notes,evidence_reference,reviewed_at,criteria').order('reviewed_at',{ascending:false}).limit(200),
        supabase.from('studyspace_book_founder_attestations').select('id,book_id,reviewer_name_snapshot,scopes,recommendation,attestation_statement,evidence_reference,credential_status_at_attestation,attested_at').order('attested_at',{ascending:false}).limit(100),
      ])
      const failed=b.error||r.error||v.error||a.error
      if(failed)throw new Error(failed.message)
      const bookRows=(b.data||[]) as unknown as Book[]
      setBooks(bookRows);setReviewers((r.data||[]) as Reviewer[]);setReviews((v.data||[]) as Review[]);setAttestations((a.data||[]) as FounderAttestation[])
      setBookId(current=>bookRows.some(item=>item.id===current)?current:bookRows[0]?.id||'')
      setReviewerId(current=>current||(r.data||[])[0]?.id||'')
    }catch(reason){setError(reason instanceof Error?reason.message:'The editorial review workspace could not be loaded.')}
    finally{setLoading(false)}
  },[])

  useEffect(()=>{void load()},[load])
  const selectedBook=useMemo(()=>books.find(item=>item.id===bookId),[books,bookId])
  const selectedReviewer=useMemo(()=>reviewers.find(item=>item.id===reviewerId),[reviewers,reviewerId])
  const fields=scope==='manuscript'?manuscriptCriteria:assessmentCriteria
  const bookReviews=reviews.filter(item=>item.book_id===bookId)
  const existing=bookReviews.filter(item=>item.review_scope===scope)
  const setCriterion=(key:string,value:string)=>setCriteria(current=>({...current,[key]:value}))

  const recordReview=async()=>{
    if(!supabase||!selectedBook||!selectedReviewer)return
    setBusy(true);setError('');setNotice('')
    try{
      if(selectedBook.status!=='in_review')throw new Error('Only books currently in editorial review can receive a new review record.')
      if(selectedReviewer.status!=='verified')throw new Error('Select a verified educator.')
      if(fields.some(([key])=>(criteria[key]||'').trim().length<3))throw new Error('Complete all seven review criteria with meaningful notes.')
      if(notes.trim().length<10)throw new Error('Enter the educator’s overall findings and any required corrections.')
      if(evidence.trim().length<8)throw new Error('Enter a signed review, dated correspondence or other evidence reference.')
      const {error:saveError}=await supabase.rpc('record_studyspace_book_editorial_review',{
        p_book_id:bookId,p_reviewer_id:reviewerId,p_review_scope:scope,p_recommendation:recommendation,
        p_criteria:Object.fromEntries(fields.map(([key])=>[key,criteria[key].trim()])),
        p_reviewer_notes:notes.trim(),p_evidence_reference:evidence.trim(),
      })
      if(saveError)throw saveError
      setNotice('Educator review evidence recorded. The book status has not been changed.')
      setCriteria({});setNotes('');setEvidence('')
      await load()
    }catch(reason){setError(reason instanceof Error?reason.message:'The educator review could not be recorded.')}
    finally{setBusy(false)}
  }

  return <section className="book-editorial-workspace">
    <header className="book-editorial-header">
      <div><span className="book-editorial-eyebrow">ACADEMIC GOVERNANCE</span><h1>Book Editorial Review</h1><p>Record verified educator decisions for manuscripts and their 60-question assessment sets. Review evidence is separate from publication approval.</p></div>
      <div className="book-editorial-count"><strong>{books.filter(book=>book.status==='in_review').length}</strong><span>Books in review</span></div>
    </header>
    {error&&<div className="book-editorial-alert error"><AlertCircle size={18}/>{error}</div>}
    {notice&&<div className="book-editorial-alert success"><CheckCircle2 size={18}/>{notice}</div>}
    <div className="book-editorial-toolbar"><span>{loading?'Loading editorial records…':`${reviewers.length} verified educators · ${reviews.length} formal reviews · ${attestations.length} Founder attestations`}</span><button type="button" className="book-editorial-secondary" onClick={()=>void load()} disabled={loading}><RefreshCw size={15}/> Refresh</button></div>
    <div className="book-editorial-grid">
      <article className="book-editorial-card">
        <h2>Record an educator review</h2>
        <p>Use this form only after the educator has completed the review. The Founder records the signed decision and evidence; this does not impersonate the educator.</p>
        <label className="book-editorial-field"><span>Book</span><select style={inputStyle} value={bookId} onChange={event=>setBookId(event.target.value)}>{books.map(book=><option key={book.id} value={book.id}>{book.title} · {book.status}</option>)}</select></label>
        {selectedBook&&<div className="book-editorial-facts"><span>{selectedBook.studyspace_book_chapters?.length||0} chapters</span><span>{selectedBook.age_min}–{selectedBook.age_max} years</span><span>{selectedBook.language}</span></div>}
        <label className="book-editorial-field"><span>Verified educator</span><select style={inputStyle} value={reviewerId} onChange={event=>setReviewerId(event.target.value)}><option value="">Select an educator</option>{reviewers.map(reviewer=><option key={reviewer.id} value={reviewer.id}>{reviewer.full_name} · {reviewer.professional_title||reviewer.affiliation}</option>)}</select></label>
        {selectedReviewer&&<p className="book-editorial-reviewer-meta">{selectedReviewer.email} · {selectedReviewer.subjects.join(', ')} · ages {selectedReviewer.minimum_age}–{selectedReviewer.maximum_age}</p>}
        <div className="book-editorial-two">
          <label className="book-editorial-field"><span>Review scope</span><select style={inputStyle} value={scope} onChange={event=>{setScope(event.target.value as 'manuscript'|'assessment');setCriteria({})}}><option value="manuscript">Full manuscript</option><option value="assessment">60-question assessment set</option></select></label>
          <label className="book-editorial-field"><span>Educator recommendation</span><select style={inputStyle} value={recommendation} onChange={event=>setRecommendation(event.target.value as typeof recommendation)}><option value="approve">Approve</option><option value="revise">Revise</option><option value="reject">Reject</option></select></label>
        </div>
        <div className="book-editorial-criteria"><h3>{scope==='manuscript'?'Manuscript review criteria':'Assessment review criteria'}</h3>{fields.map(([key,label])=><label className="book-editorial-field" key={key}><span>{label}</span><textarea style={{...inputStyle,minHeight:76,resize:'vertical'}} value={criteria[key]||''} onChange={event=>setCriterion(key,event.target.value)} placeholder="Summarise what the educator checked and found…"/></label>)}</div>
        <label className="book-editorial-field"><span>Educator’s overall findings and corrections</span><textarea style={{...inputStyle,minHeight:100,resize:'vertical'}} value={notes} onChange={event=>setNotes(event.target.value)} placeholder="Record the educator's actual decision, strengths, corrections and any conditions…"/></label>
        <label className="book-editorial-field"><span>Evidence reference</span><input style={inputStyle} value={evidence} onChange={event=>setEvidence(event.target.value)} placeholder="Signed review document ID, dated email/thread reference…"/></label>
        <button type="button" style={buttonStyle} onClick={()=>void recordReview()} disabled={busy||loading||!selectedBook||!selectedReviewer||selectedBook.status!=='in_review'}><ClipboardCheck size={16}/>{busy?'Recording…':'Record educator review'}</button>
        {!reviewers.length&&<div className="book-editorial-alert error"><ShieldCheck size={17}/>No verified educators are registered. Register and verify a qualified educator in Game Content before recording book reviews.</div>}
      </article>
      <aside className="book-editorial-card">
        <h2>Review history</h2><p>Each title requires a passed manuscript review and a passed assessment review. A revision or rejection remains visible in the audit trail.</p>
        {!selectedBook?<p className="book-editorial-empty">No books are currently available for review.</p>:<><h3>{selectedBook.title}</h3>{(['manuscript','assessment'] as const).map(kind=><div className="book-editorial-history" key={kind}><strong>{kind==='manuscript'?'Manuscript':'Assessment set'}</strong>{existing.filter(item=>item.review_scope===kind).length===0?<span className="book-editorial-empty">No review recorded</span>:existing.filter(item=>item.review_scope===kind).map(item=><div className="book-editorial-history-row" key={item.id}><span>{item.reviewer_name_snapshot} · {new Date(item.reviewed_at).toLocaleDateString()}</span><b className={item.recommendation}>{item.recommendation}</b><small>{item.evidence_reference}</small><p>{item.reviewer_notes}</p></div>)}</div>)}</>}
        <div className="book-editorial-history" style={{marginTop:22,paddingTop:18,borderTop:'1px solid var(--border,#d7dce5)'}}>
          <strong>Founder attestations (separate from educator reviews)</strong>
          {attestations.filter(item=>item.book_id===bookId).length===0?<span className="book-editorial-empty">No Founder attestation recorded</span>:attestations.filter(item=>item.book_id===bookId).map(item=><div className="book-editorial-history-row" key={item.id}><span>{item.reviewer_name_snapshot} · {new Date(item.attested_at).toLocaleString()}</span><b className="approve">Verbal approval attested</b><small>{item.scopes.join(' + ')} · credentials: {item.credential_status_at_attestation.replaceAll('_',' ')}</small><p>{item.attestation_statement}</p><small>{item.evidence_reference}</small></div>)}
        </div>
      </aside>
    </div>
    <footer className="book-editorial-footnote"><ShieldCheck size={16}/>Only active MFA-verified Founder accounts can view and record these entries. Review records do not approve or publish books.</footer>
  </section>
}
