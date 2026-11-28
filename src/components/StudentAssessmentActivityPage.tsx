import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, BookOpen, CheckCircle2, Clock3, FileText, RefreshCw,
  Search, ShieldCheck, Sparkles, Users, AlertCircle, ChevronRight,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import "./student-assessment-activity.css";

type Learner = {
  id:string; student_id:string|null; full_name:string|null; preferred_name:string|null;
  institution:string|null; education_level:string|null; grade:string|null; curriculum:string|null;
  course:string|null; role:string;
};
type ExerciseSet = {
  id:string; created_by:string; title:string; instructions:string; subject_name:string;
  education_level:string|null; grade:string|null; curriculum:string|null; question_count:number;
  is_published:boolean; created_at:string; review_status:string; duration_minutes:number;
  due_date:string|null; language:string|null;
};
type Assignment = {
  id:string; exercise_set_id:string; learner_id:string; assigned_by:string;
  assigned_at:string; available_at:string; due_at:string|null; assignment_type:string;
};
type Question = {
  id:string; exercise_set_id:string; position:number; question_type:string; prompt:string;
  content:Record<string,unknown>|null; explanation:string|null; points:number; topic:string|null; difficulty:string|null;
};
type AnswerKey = { question_id:string; answer_key:Record<string,unknown>|null };
type Attempt = {
  id:string; assignment_id:string; learner_id:string; answers:Record<string,unknown>|null;
  score:number|null; total_points:number|null; submitted_at:string; manual_marks:Record<string,number>|null;
  teacher_feedback:string|null; marked_at:string|null; marking_status:string|null;
  marking_details:Record<string,Record<string,unknown>>|null; teacher_review_required:boolean;
  ai_marked_at:string|null; submitted_late:boolean|null;
};
type Progress = {
  assignment_id:string; learner_id:string; status:string; total_questions:number;
  answered_count:number; started_at:string; last_activity_at:string; completed_at:string|null;
};
type PracticeRequest = {
  id:string; learner_id:string; subject_name:string; topic:string|null; question_count:number;
  status:string; exercise_assignment_id:string|null; material_review_id:string|null;
  error_message:string|null; created_at:string; updated_at:string; language:string|null;
};
type ActivityStatus = "completed"|"needs_review"|"in_progress"|"paused"|"inactive"|"not_started"|"saved";
type Activity = {
  id:string; set:ExerciseSet; learner:Learner; assignment:Assignment|null;
  questions:Question[]; answerKeys:Record<string,Record<string,unknown>>;
  attempts:Attempt[]; progress:Progress|null; request:PracticeRequest|null;
  status:ActivityStatus; latestAttempt:Attempt|null;
};
const statusLabels:Record<ActivityStatus,string>={
  completed:"Completed",needs_review:"Needs teacher marking",in_progress:"In progress",
  paused:"Paused · unfinished",inactive:"Inactive 7+ days · possibly abandoned",
  not_started:"Not attempted",saved:"Saved · not assigned",
};
const requestLabels:Record<string,string>={
  queued:"Queued",processing:"Preparing · central engine",
  waiting_for_material:"Waiting for learning material",waiting_for_study_pack:"Waiting for learning material",
  ready:"Ready",failed:"Failed",cancelled:"Cancelled",
};
const stamp=(value?:string|null)=>value?new Date(value).toLocaleString([],{
  day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",
}):"—";
const nameOf=(learner:Learner)=>learner.preferred_name||learner.full_name||"Learner";
const human=(value:unknown):string=>{
  if(value===null||value===undefined||value==="")return "—";
  if(typeof value==="string"||typeof value==="number"||typeof value==="boolean")return String(value);
  try{return JSON.stringify(value,null,2);}catch{return String(value);}
};
const pct=(score:unknown,total:unknown)=>{
  const s=Number(score),t=Number(total);
  return Number.isFinite(s)&&Number.isFinite(t)&&t>0?Math.round(s/t*1000)/10:null;
};
const activityType=(item:Activity)=>item.assignment?.assignment_type==="scheduled_assessment"?"Scheduled assessment"
  :item.assignment?.assignment_type==="practice"?"Student practice"
  :"Student-saved activity";
const isStale=(value:string|null|undefined)=>Boolean(value&&Date.now()-new Date(value).getTime()>7*24*60*60*1000);

export default function StudentAssessmentActivityPage(){
  const [activities,setActivities]=useState<Activity[]>([]);
  const [learners,setLearners]=useState<Learner[]>([]);
  const [requests,setRequests]=useState<PracticeRequest[]>([]);
  const [loading,setLoading]=useState(true);
  const [refreshing,setRefreshing]=useState(false);
  const [error,setError]=useState("");
  const [query,setQuery]=useState("");
  const [statusFilter,setStatusFilter]=useState("all");
  const [selectedId,setSelectedId]=useState("");
  const [showRequests,setShowRequests]=useState(true);

  const refresh=useCallback(async()=>{
    if(!supabase){setError("StudySpace is not connected.");setLoading(false);return;}
    setRefreshing(true);setError("");
    try{
      const {data:learnerRows,error:learnerError}=await supabase.from("profiles")
        .select("id,student_id,full_name,preferred_name,institution,education_level,grade,curriculum,course,role")
        .eq("role","learner").order("created_at",{ascending:false}).limit(1000);
      if(learnerError)throw learnerError;
      const learnerRowsSafe=(learnerRows||[]) as Learner[];
      setLearners(learnerRowsSafe);
      const learnerIds=learnerRowsSafe.map(row=>row.id);
      if(!learnerIds.length){
        setActivities([]);setRequests([]);setLoading(false);setRefreshing(false);return;
      }
      const [requestResult,progressResult,setResult]=await Promise.all([
        supabase.from("learner_practice_requests").select("id,learner_id,subject_name,topic,question_count,status,exercise_assignment_id,material_review_id,error_message,created_at,updated_at,language")
          .in("learner_id",learnerIds).order("created_at",{ascending:false}).limit(1000),
        supabase.from("student_assessment_activity").select("assignment_id,learner_id,status,total_questions,answered_count,started_at,last_activity_at,completed_at")
          .in("learner_id",learnerIds).order("last_activity_at",{ascending:false}).limit(1000),
        supabase.from("exercise_sets").select("id,created_by,title,instructions,subject_name,education_level,grade,curriculum,question_count,is_published,created_at,review_status,duration_minutes,due_date,language")
          .in("created_by",learnerIds).order("created_at",{ascending:false}).limit(1000),
      ]);
      if(requestResult.error)throw requestResult.error;
      if(progressResult.error)throw progressResult.error;
      if(setResult.error)throw setResult.error;
      const nextRequests=(requestResult.data||[]) as PracticeRequest[];
      const progressRows=(progressResult.data||[]) as Progress[];
      const sets=(setResult.data||[]) as ExerciseSet[];
      setRequests(nextRequests);
      if(!sets.length){setActivities([]);setLoading(false);setRefreshing(false);return;}
      const setIds=sets.map(row=>row.id);
      const [assignmentResult,questionResult]=await Promise.all([
        supabase.from("exercise_assignments").select("id,exercise_set_id,learner_id,assigned_by,assigned_at,available_at,due_at,assignment_type")
          .in("exercise_set_id",setIds).in("assignment_type",["practice","scheduled_assessment"])
          .order("assigned_at",{ascending:false}).limit(2000),
        supabase.from("exercise_questions").select("id,exercise_set_id,position,question_type,prompt,content,explanation,points,topic,difficulty")
          .in("exercise_set_id",setIds).order("position",{ascending:true}).limit(5000),
      ]);
      if(assignmentResult.error)throw assignmentResult.error;
      if(questionResult.error)throw questionResult.error;
      const assignments=(assignmentResult.data||[]) as Assignment[];
      const questions=(questionResult.data||[]) as Question[];
      const assignmentIds=assignments.map(row=>row.id);
      const questionIds=questions.map(row=>row.id);
      const [attemptResult,keyResult]=await Promise.all([
        assignmentIds.length
          ?supabase.from("exercise_attempts").select("id,assignment_id,learner_id,answers,score,total_points,submitted_at,manual_marks,teacher_feedback,marked_at,marking_status,marking_details,teacher_review_required,ai_marked_at,submitted_late")
            .in("assignment_id",assignmentIds).order("submitted_at",{ascending:false}).limit(4000)
          :Promise.resolve({data:[],error:null} as any),
        questionIds.length
          ?supabase.from("exercise_answer_keys").select("question_id,answer_key").in("question_id",questionIds)
          :Promise.resolve({data:[],error:null} as any),
      ]);
      if(attemptResult.error)throw attemptResult.error;
      if(keyResult.error)throw keyResult.error;
      const profileMap=new Map(learnerRowsSafe.map(row=>[row.id,row]));
      const attempts=(attemptResult.data||[]) as Attempt[];
      const answerKeys=Object.fromEntries(((keyResult.data||[]) as AnswerKey[]).map(row=>[row.question_id,row.answer_key||{}]));
      const assignmentBySet=new Map<string,Assignment[]>();
      for(const assignment of assignments){
        const list=assignmentBySet.get(assignment.exercise_set_id)||[];
        list.push(assignment);assignmentBySet.set(assignment.exercise_set_id,list);
      }
      const requestByAssignment=new Map(nextRequests.filter(row=>row.exercise_assignment_id).map(row=>[row.exercise_assignment_id!,row]));
      const progressByAssignment=new Map(progressRows.map(row=>[row.assignment_id,row]));
      const next:Activity[]=[];
      for(const set of sets){
        const learner=profileMap.get(set.created_by);
        if(!learner)continue;
        const setQuestions=questions.filter(row=>row.exercise_set_id===set.id);
        const assigned=assignmentBySet.get(set.id)||[];
        const targets=assigned.length?assigned:[null];
        for(const assignment of targets){
          const attemptRows=assignment?attempts.filter(row=>row.assignment_id===assignment.id):[];
          const latestAttempt=attemptRows[0]||null;
          const progress=assignment?progressByAssignment.get(assignment.id)||null:null;
          const currentStatus:ActivityStatus=!assignment?"saved"
            :latestAttempt?(latestAttempt.teacher_review_required?"needs_review":"completed")
            :progress?.status==="submitted"?"completed"
            :isStale(progress?.last_activity_at)?"inactive"
            :progress?.status==="paused"?"paused"
            :progress?.status==="in_progress"?"in_progress"
            :"not_started";
          next.push({
            id:assignment?.id||"saved-"+set.id,set,learner,assignment,questions:setQuestions,
            answerKeys:Object.fromEntries(setQuestions.map(q=>[q.id,answerKeys[q.id]||{}])),
            attempts:attemptRows,progress,request:assignment?requestByAssignment.get(assignment.id)||null:null,
            status:currentStatus,latestAttempt,
          });
        }
      }
      next.sort((a,b)=>new Date(b.set.created_at).getTime()-new Date(a.set.created_at).getTime());
      setActivities(next);
      setSelectedId(current=>next.some(item=>item.id===current)?current:next[0]?.id||"");
    }catch(cause){
      setError(cause instanceof Error?cause.message:"Student assessment activity could not be loaded.");
    }finally{
      setLoading(false);setRefreshing(false);
    }
  },[]);

  useEffect(()=>{void refresh();},[refresh]);

  const visible=useMemo(()=>{
    const term=query.trim().toLowerCase();
    return activities.filter(item=>{
      const matchStatus=statusFilter==="all"||item.status===statusFilter;
      const haystack=[nameOf(item.learner),item.learner.student_id,item.learner.institution,item.learner.grade,
        item.learner.curriculum,item.set.title,item.set.subject_name,item.request?.topic,
        ...item.questions.map(q=>q.topic)].join(" ").toLowerCase();
      return matchStatus&&(!term||haystack.includes(term));
    });
  },[activities,query,statusFilter]);
  const selected=visible.find(item=>item.id===selectedId)||visible[0]||null;
  const completed=activities.filter(item=>item.status==="completed"||item.status==="needs_review").length;
  const unfinished=activities.filter(item=>["in_progress","paused"].includes(item.status)).length;
  const inactive=activities.filter(item=>item.status==="inactive").length;
  const attemptsCount=activities.reduce((sum,item)=>sum+item.attempts.length,0);
  const scores=activities.flatMap(item=>item.attempts.map(attempt=>pct(attempt.score,attempt.total_points))).filter((v):v is number=>v!==null);
  const mean=scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length*10)/10:null;

  return <div className="subpage student-activity-page">
    <header className="student-activity-header">
      <div>
        <div className="eyebrow"><ShieldCheck size={14}/> STUDENT OVERSIGHT · READ ONLY</div>
        <h1>Student <span>activity.</span></h1>
        <p className="page-subtitle">Inspect student-generated tests, saved questions, answer keys, attempts, marks and learning progress. Personal student activities do not require Monitor approval; teacher-provided notes and learning objectives remain in their separate review workflow.</p>
      </div>
      <button className="primary-button" type="button" onClick={()=>void refresh()} disabled={refreshing}>
        <RefreshCw size={16} className={refreshing?"ss-spin":""}/>{refreshing?"Refreshing…":"Refresh activity"}
      </button>
    </header>

    <section className="stats-grid student-activity-kpis">
      <article className="stat-card"><div className="stat-top"><span><BookOpen size={15}/> GENERATED ACTIVITIES</span><Sparkles size={17}/></div><div className="stat-value">{activities.length}</div><div className="stat-detail">Student-created assessment sets</div></article>
      <article className="stat-card"><div className="stat-top"><span><FileText size={15}/> SUBMITTED ATTEMPTS</span><Activity size={17}/></div><div className="stat-value">{attemptsCount}</div><div className="stat-detail">All recorded submissions</div></article>
      <article className="stat-card"><div className="stat-top"><span><Clock3 size={15}/> UNFINISHED</span><Clock3 size={17}/></div><div className="stat-value">{unfinished}</div><div className="stat-detail">Currently in progress or paused</div></article>
      <article className="stat-card"><div className="stat-top"><span><AlertCircle size={15}/> INACTIVE</span><Users size={17}/></div><div className="stat-value">{inactive}</div><div className="stat-detail">No progress update in 7+ days</div></article>
      <article className="stat-card"><div className="stat-top"><span><CheckCircle2 size={15}/> COMPLETED</span><CheckCircle2 size={17}/></div><div className="stat-value">{completed}</div><div className="stat-detail">Submitted or awaiting a final teacher mark</div></article>
      <article className="stat-card"><div className="stat-top"><span><Activity size={15}/> AVERAGE SCORE</span><Activity size={17}/></div><div className="stat-value">{mean===null?"—":mean+"%"}</div><div className="stat-detail">Across submitted attempts with scores</div></article>
    </section>

    {error&&<div className="inline-message error-message" role="alert">{error}<button type="button" className="secondary-button" onClick={()=>void refresh()}>Retry</button></div>}

    <section className="student-activity-workspace">
      <div className="student-activity-list panel">
        <div className="student-activity-list-head"><div><span className="eyebrow">CENTRAL ASSESSMENT RECORD</span><h2>Generated activities</h2><p>{visible.length} matching records · latest first</p></div><span className="student-activity-count">{activities.length}</span></div>
        <label className="student-activity-search"><Search size={16}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search learner, Student ID, subject or topic"/></label>
        <select className="student-activity-filter" value={statusFilter} onChange={event=>setStatusFilter(event.target.value)} aria-label="Filter activity status">
          <option value="all">All activity states</option>
          <option value="not_started">Not attempted</option>
          <option value="in_progress">In progress</option>
          <option value="paused">Paused · unfinished</option>
          <option value="inactive">Inactive 7+ days</option>
          <option value="completed">Completed</option>
          <option value="needs_review">Needs teacher marking</option>
          <option value="saved">Saved · not assigned</option>
        </select>
        <div className="student-activity-items">
          {loading?<div className="student-activity-empty"><RefreshCw size={20} className="ss-spin"/>Loading student activity…</div>
          :visible.length?visible.map(item=><button type="button" key={item.id} className={"student-activity-item"+(selected?.id===item.id?" is-selected":"")} onClick={()=>setSelectedId(item.id)}>
            <span className="student-activity-item-top"><strong>{item.set.title}</strong><span className={"student-activity-status status-"+item.status}>{statusLabels[item.status]}</span></span>
            <span className="student-activity-learner">{nameOf(item.learner)} · {item.learner.student_id||"Student ID unavailable"}</span>
            <span className="student-activity-item-meta">{item.set.subject_name}{item.request?.topic?" · "+item.request.topic:""} · {item.questions.length} questions</span>
            <span className="student-activity-item-bottom"><span>{activityType(item)}</span><span>{stamp(item.set.created_at)}</span><ChevronRight size={15}/></span>
          </button>)
          :<div className="student-activity-empty"><BookOpen size={23}/><strong>No matching activities</strong><span>Try a different search or status filter.</span></div>}
        </div>
      </div>

      <div className="student-activity-detail panel">
        {!selected?<div className="student-activity-empty"><BookOpen size={24}/><strong>Select an activity</strong><span>Choose a saved student assessment to inspect its full record.</span></div>
        :<>
          <div className="student-activity-detail-head">
            <div><div className="eyebrow">ACTIVITY DETAIL · {activityType(selected).toUpperCase()}</div><h2>{selected.set.title}</h2><p>{selected.set.subject_name}{selected.request?.topic?" · "+selected.request.topic:""}</p></div>
            <span className={"student-activity-status status-"+selected.status}>{statusLabels[selected.status]}</span>
          </div>
          <div className="student-activity-learner-card">
            <div className="student-activity-avatar">{nameOf(selected.learner).slice(0,1).toUpperCase()}</div>
            <div><strong>{nameOf(selected.learner)}</strong><span>{selected.learner.student_id||"Student ID unavailable"} · {selected.learner.institution||"Institution not recorded"}</span><small>{[selected.learner.education_level,selected.learner.grade,selected.learner.curriculum,selected.learner.course].filter(Boolean).join(" · ")||"Academic profile details unavailable"}</small></div>
          </div>
          <div className="student-activity-metadata">
            <div><small>SAVED / GENERATED</small><strong>{stamp(selected.set.created_at)}</strong></div>
            <div><small>SUBJECT / TOPIC</small><strong>{selected.set.subject_name}{selected.request?.topic?" · "+selected.request.topic:""}</strong></div>
            <div><small>CURRICULUM</small><strong>{selected.set.curriculum||selected.learner.curriculum||"Not recorded"}</strong></div>
            <div><small>LEVEL / GRADE</small><strong>{[selected.set.education_level||selected.learner.education_level,selected.set.grade||selected.learner.grade].filter(Boolean).join(" · ")||"Not recorded"}</strong></div>
            <div><small>QUESTION COUNT</small><strong>{selected.questions.length} / {selected.set.question_count}</strong></div>
            <div><small>LANGUAGE / DURATION</small><strong>{selected.set.language||"English"} · {selected.set.duration_minutes} min</strong></div>
          </div>
          {selected.progress&&<div className="student-activity-progress">
            <div><span>Latest learner progress</span><strong>{selected.progress.answered_count} of {selected.progress.total_questions} answered · {selected.progress.total_questions?Math.round(selected.progress.answered_count/selected.progress.total_questions*100):0}%</strong></div>
            <div className="student-activity-progress-track"><span style={{width:(selected.progress.total_questions?Math.min(100,selected.progress.answered_count/selected.progress.total_questions*100):0)+"%"}}/></div>
            <small>Started {stamp(selected.progress.started_at)} · Last active {stamp(selected.progress.last_activity_at)}{selected.progress.status==="paused"?" · Paused by learner":""}</small>
            {selected.status==="inactive"&&<small className="student-activity-warning">No progress has been recorded for more than 7 days. This may be an abandoned activity; the system does not assume the learner discarded it.</small>}
          </div>}
          {selected.set.instructions&&<div className="student-activity-instructions"><span className="eyebrow">ASSESSMENT INSTRUCTIONS</span><p>{selected.set.instructions}</p></div>}

          <section className="student-activity-section">
            <div className="student-activity-section-heading"><div><span className="eyebrow">SAVED CONTENT</span><h3>Generated questions & answer keys</h3></div><span>{selected.questions.length} questions</span></div>
            {selected.questions.map((question,index)=>{
              const key=selected.answerKeys[question.id]||{};
              const content=question.content||{};
              const evidence=String(content.source_evidence||key.source_evidence||"");
              const reference=String(content.source_reference||key.source_reference||"");
              const sourceMode=String(content.source_mode||key.source_mode||"");
              return <details className="student-activity-question" key={question.id} open={index===0}>
                <summary><span>Q{index+1}</span><strong>{question.prompt}</strong><small>{question.question_type.replace(/_/g," ")} · {question.points} mark(s)</small></summary>
                <div className="student-activity-question-body">
                  {Array.isArray(content.options)&&content.options.length>0&&<div><small>Options</small><ul>{(content.options as unknown[]).map((value,i)=><li key={i}>{human(value)}</li>)}</ul></div>}
                  {Array.isArray(content.pairs)&&content.pairs.length>0&&<div><small>Matching pairs</small><ul>{(content.pairs as Array<Record<string,unknown>>).map((pair,i)=><li key={i}>{human(pair.left)} <span>↔</span> {human(pair.right)}</li>)}</ul></div>}
                  <div className="student-activity-answer-key"><small>Correct answer / marking key</small><pre>{human(key.answer??key.acceptedAnswers??key.pairs??"Not stored")}</pre></div>
                  <div><small>Explanation</small><p>{String(key.explanation||question.explanation||"No explanation stored.")}</p></div>
                  <div className="student-activity-provenance"><small>Question provenance</small><span>{sourceMode==="general_revision"?"General subject knowledge · not teacher-provided":sourceMode==="assigned_teacher_material"?"Based on teacher-provided material assigned to this learner":sourceMode==="learner_uploaded_material"?"Based on learner-uploaded notes · not teacher-approved":sourceMode==="mixed_study_material"?"Based on assigned teacher resources and learner-uploaded notes":sourceMode==="verified_question_bank"?"Verified central question bank":sourceMode||"Provenance not recorded"}</span>{reference&&<p>{reference}</p>}{evidence&&<blockquote>{evidence}</blockquote>}</div>
                </div>
              </details>;
            })}
          </section>

          <section className="student-activity-section">
            <div className="student-activity-section-heading"><div><span className="eyebrow">LEARNER SUBMISSIONS</span><h3>Attempts, scores & marking</h3></div><span>{selected.attempts.length} attempts</span></div>
            {!selected.attempts.length?<div className="student-activity-empty compact"><Clock3 size={20}/><strong>{selected.progress?"No submitted attempt yet":"No attempt recorded"}</strong><span>{selected.progress?"This assessment has been opened but not submitted.":"The learner has not opened or submitted this assessment."}</span></div>
            :selected.attempts.map((attempt,index)=>{
              const percentage=pct(attempt.score,attempt.total_points);
              return <details className="student-activity-attempt" key={attempt.id} open={index===0}>
                <summary><strong>Attempt {selected.attempts.length-index}</strong><span>{stamp(attempt.submitted_at)}</span><b>{attempt.score??"—"} / {attempt.total_points??"—"} {percentage===null?"":"· "+percentage+"%"}</b></summary>
                <div className="student-activity-attempt-meta">
                  <span>Marking: {attempt.marking_status||"Pending"}</span>
                  <span>{attempt.teacher_review_required?"Teacher review required":"No teacher review flagged"}</span>
                  <span>{attempt.marked_at?"Marked "+stamp(attempt.marked_at):"Not marked yet"}</span>
                  {attempt.submitted_late&&<span>Submitted late</span>}
                </div>
                {attempt.teacher_feedback&&<blockquote className="student-activity-feedback">{attempt.teacher_feedback}</blockquote>}
                <div className="student-activity-submitted-answers">
                  {selected.questions.map((question,qIndex)=>{
                    const answer=(attempt.answers||{})[question.id];
                    const detail=attempt.marking_details?.[question.id]||{};
                    const manual=attempt.manual_marks?.[question.id];
                    return <div key={question.id}><strong>Q{qIndex+1} · {question.topic||selected.set.subject_name}</strong><p><small>Student answer</small>{human(answer)}</p><p><small>Marking feedback</small>{String(detail.feedback||"No question-level feedback recorded.")}</p>{manual!==undefined&&<p><small>Teacher mark</small>{manual} / {question.points}</p>}</div>;
                  })}
                </div>
              </details>;
            })}
          </section>
        </>}
      </div>
    </section>

    <section className="student-activity-requests panel">
      <button type="button" className="student-activity-requests-toggle" onClick={()=>setShowRequests(value=>!value)}>
        <div><span className="eyebrow">REQUEST AUDIT TRAIL</span><h2>Practice generation requests</h2><p>Request history, preparation outcome and any error messages.</p></div>
        <span>{requests.length} records · {showRequests?"Hide":"Show"}</span>
      </button>
      {showRequests&&<div className="student-activity-table-wrap">
        <table className="student-activity-table"><thead><tr><th>Student</th><th>Subject / topic</th><th>Questions</th><th>Status</th><th>Requested</th><th>Updated</th><th>Preparation note</th></tr></thead>
          <tbody>{requests.map(request=>{
            const learner=learners.find(item=>item.id===request.learner_id);
            const name=learner?nameOf(learner):"Learner";
            const sid=learner?.student_id||"—";
            return <tr key={request.id}><td><strong>{name}</strong><small>{sid}</small></td><td>{request.subject_name}<small>{request.topic||"General revision"}</small></td><td>{request.question_count}</td><td><span className={"student-activity-status status-"+(request.status==="ready"?"completed":request.status==="failed"?"needs_review":"in_progress")}>{requestLabels[request.status]||request.status}</span></td><td>{stamp(request.created_at)}</td><td>{stamp(request.updated_at)}</td><td>{request.error_message|| (request.status==="ready"?"Stored and assigned":"—")}</td></tr>;
          })}{!requests.length&&<tr><td colSpan={7}>No practice generation requests recorded.</td></tr>}</tbody>
        </table>
      </div>}
    </section>
    <p className="student-activity-footnote"><ShieldCheck size={14}/> This workspace is read-only. Answer keys and learner records remain protected by administrator access and MFA. Teacher-supplied content approvals remain in Learning Materials.</p>
  </div>;
}
