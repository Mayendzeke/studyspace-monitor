import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Award, CalendarDays, Camera, CheckCircle2, Crown, RefreshCw, ShieldCheck, Users, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import './AnnualSchoolAwardsManager.css'

type AnnualAward = {
  id:string; award_year:number; school_name_snapshot:string; school_source_version:string|null; learner_name_snapshot:string; award_rank:number
  xp_total_snapshot:number|string; xp_reward:number; access_months:number; award_expires_at:string
  code_expires_at:string|null; redeemed_at:string|null
}
const BENEFITS:Record<number,string>={1:'6 months complimentary access + 50 XP',2:'3 months complimentary access + 50 XP',3:'1 month complimentary access + 50 XP',4:'50 XP',5:'100 XP'}

export default function AnnualSchoolAwardsManager() {
  const [awards,setAwards]=useState<AnnualAward[]>([])
  const [schoolCount,setSchoolCount]=useState(0)
  const [year,setYear]=useState(new Date().getFullYear())
  const [code,setCode]=useState('')
  const [search,setSearch]=useState('')
  const [scannerOpen,setScannerOpen]=useState(false)
  const [loading,setLoading]=useState(true)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const videoRef=useRef<HTMLVideoElement>(null)
  const streamRef=useRef<MediaStream|null>(null)

  const stopScanner=useCallback(()=>{
    streamRef.current?.getTracks().forEach(track=>track.stop())
    streamRef.current=null
    setScannerOpen(false)
  },[])

  const load=useCallback(async()=>{
    const client=supabase
    if(!client){setError('Supabase is not connected.');setLoading(false);return}
    setLoading(true);setError('')
    const [awardResult,schoolResult]=await Promise.all([
      client.from('studyspace_annual_school_awards').select('id,award_year,school_name_snapshot,school_source_version,learner_name_snapshot,award_rank,xp_total_snapshot,xp_reward,access_months,award_expires_at,code_expires_at,redeemed_at').order('award_year',{ascending:false}).order('school_name_snapshot').order('award_rank'),
      client.from('studyspace_institutions').select('id',{count:'exact',head:true}).eq('country','Eswatini').in('institution_type',['primary_school','secondary_school','combined_school']).eq('verification_status','verified').filter('metadata->>dataset','eq','emis_school_directory'),
    ])
    if(awardResult.error)setError(awardResult.error.message)
    else setAwards((awardResult.data||[]) as AnnualAward[])
    setSchoolCount(schoolResult.count||0)
    setLoading(false)
  },[])

  useEffect(()=>{void load()},[load])
  useEffect(()=>()=>stopScanner(),[stopScanner])

  const filtered=useMemo(()=>awards.filter(item=>[item.school_name_snapshot,item.learner_name_snapshot,String(item.award_year)].join(' ').toLowerCase().includes(search.toLowerCase())),[awards,search])
  const redeemed=awards.filter(item=>item.redeemed_at).length
  const awardsWindowOpen=new Date().getMonth()===11&&new Date().getDate()>=20

  async function runAwards() {
    const client=supabase
    if(!client)return
    setBusy(true);setError('');setNotice('')
    const {data,error:runError}=await client.rpc('run_studyspace_annual_school_awards',{p_year:year})
    if(runError)setError(runError.message)
    else {setNotice('Annual awards run completed: '+JSON.stringify(data));await load()}
    setBusy(false)
  }

  const redeemAward=useCallback(async(value:string)=>{
    const client=supabase
    if(!client)return
    const normalized=value.trim().toUpperCase().replace(/[^A-F0-9]/g,'').slice(0,20)
    if(!/^[A-F0-9]{20}$/.test(normalized)){setError('Enter or scan a valid 20-character award code.');return}
    setBusy(true);setError('');setNotice('')
    const {data,error:redeemError}=await client.rpc('redeem_studyspace_annual_school_award',{p_code:normalized})
    if(redeemError)setError(redeemError.message)
    else {setNotice('Award redeemed successfully: '+JSON.stringify(data));setCode('');await load()}
    setBusy(false)
  },[load])

  async function startScanner() {
    const Detector=(window as Window & {BarcodeDetector?:new(options:{formats:string[]})=>{detect(source:CanvasImageSource):Promise<Array<{rawValue:string}>>}}).BarcodeDetector
    if(!Detector){setError('QR scanning is not supported in this browser. Enter the award code manually.');return}
    if(!navigator.mediaDevices?.getUserMedia){setError('Camera access is unavailable. Enter the award code manually.');return}
    try {streamRef.current=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});setScannerOpen(true);setError('')}
    catch {setError('Camera permission was not granted. Enter the award code manually.')}
  }

  useEffect(()=>{
    if(!scannerOpen)return
    const Detector=(window as Window & {BarcodeDetector?:new(options:{formats:string[]})=>{detect(source:CanvasImageSource):Promise<Array<{rawValue:string}>>}}).BarcodeDetector
    const video=videoRef.current
    if(!Detector||!video||!streamRef.current)return
    video.srcObject=streamRef.current;void video.play().catch(()=>setError('Camera preview could not start.'))
    const detector=new Detector({formats:['qr_code']})
    let frame=0,stopped=false,detecting=false
    const scan=async()=>{
      if(stopped)return
      if(!detecting&&video.readyState>=2){
        detecting=true
        try {
          const result=await detector.detect(video)
          const raw=result[0]?.rawValue
          if(raw){let candidate=raw;try{const url=new URL(raw);candidate=url.searchParams.get('award')||url.searchParams.get('code')||raw}catch{};stopScanner();void redeemAward(candidate);return}
        }catch{}finally{detecting=false}
      }
      if(!stopped)frame=window.requestAnimationFrame(()=>{void scan()})
    }
    frame=window.requestAnimationFrame(()=>{void scan()})
    return()=>{stopped=true;window.cancelAnimationFrame(frame)}
  },[scannerOpen,stopScanner,redeemAward])

  return <div className="subpage annual-awards-page">
    <div className="welcome-row"><div><div className="eyebrow"><Award size={14}/> ANNUAL SCHOOL RECOGNITION</div><h1>School awards.</h1><p className="page-subtitle">Top five learners per source-verified Eswatini school, ranked from the official XP ledger at the 19 December cutoff. Redemption is account-bound and single-use.</p></div><button className="secondary-button" onClick={()=>void load()} disabled={loading}><RefreshCw size={15}/> Refresh</button></div>
    {notice&&<p className="inline-message" role="status">{notice}</p>}{error&&<p className="inline-message error-message" role="alert">{error}</p>}
    <div className="directory-stats-grid"><article className="panel"><span>SOURCE-VERIFIED EMIS RECORDS</span><strong>{schoolCount.toLocaleString()} / 993</strong><small>EMIS 2023/2024 names are source-verified; current operating status is not individually confirmed.</small></article><article className="panel"><span>AWARDS ISSUED</span><strong>{awards.length.toLocaleString()}</strong><small>Top five learners per school</small></article><article className="panel"><span>REDEEMED</span><strong>{redeemed.toLocaleString()}</strong><small>Single-use awards applied to learner accounts</small></article></div>
    <section className="panel assignment-setup-panel"><div className="panel-heading"><div><h2>Generate annual awards</h2><p>The scheduled job runs from 20 December in Eswatini and retries while the 993-record EMIS source import is completed.</p></div><CalendarDays size={19}/></div>
      <div className="studio-form-grid"><label className="studio-field">Award year<input type="number" min="2026" max="2100" value={year} onChange={e=>setYear(Number(e.target.value))}/></label><div className="studio-field studio-field-wide"><span>Prize schedule</span><p>1st: 6 months + 50 XP · 2nd: 3 months + 50 XP · 3rd: 1 month + 50 XP · 4th: 50 XP · 5th: 100 XP</p></div></div>
      <div className="studio-actions"><button className="primary-button" onClick={()=>void runAwards()} disabled={busy||loading||schoolCount<993||!awardsWindowOpen}><Award size={15}/>{busy?'Working…':'Run / complete awards for '+year}</button>{!awardsWindowOpen?<span className="form-hint">Manual generation opens on 20 December Eswatini time; the scheduled job handles the annual run.</span>:schoolCount<993&&<span className="form-hint">Blocked until all 993 official EMIS records are source-verified ({schoolCount} currently verified).</span>}</div>
    </section>
    <section className="panel assignment-setup-panel"><div className="panel-heading"><div><h2>Redeem an award QR / code</h2><p>Scan the learner's QR code or enter the 20-character one-time code. Redemption applies the XP and access benefit automatically.</p></div><ShieldCheck size={19}/></div>
      <div className="studio-form-grid"><label className="studio-field studio-field-wide">Award code<input value={code} onChange={e=>setCode(e.target.value.toUpperCase().replace(/[^A-F0-9]/g,'').slice(0,20))} placeholder="Enter 20-character award code" maxLength={20}/></label></div>
      <div className="studio-actions"><button className="primary-button" onClick={()=>void redeemAward(code)} disabled={busy||code.length!==20}><CheckCircle2 size={15}/> Redeem code</button><button className="secondary-button" onClick={()=>void startScanner()} disabled={busy||scannerOpen}><Camera size={15}/> Scan QR code</button>{scannerOpen&&<button className="secondary-button" onClick={stopScanner}><X size={14}/> Stop camera</button>}</div>
      {scannerOpen&&<div className="award-scanner"><video ref={videoRef} autoPlay playsInline muted/><span>Hold the learner's award QR code inside the camera view.</span></div>}
    </section>
    <section className="panel assignment-setup-panel"><div className="panel-heading"><div><h2>Annual award register</h2><p>Search winners and check redemption status.</p></div><Users size={19}/></div>
      <input className="directory-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search school, learner or year"/>
      {loading?<div className="draft-empty">Loading award register…</div>:filtered.length?<div className="saved-draft-list">{filtered.map(item=><article className="saved-draft" key={item.id}><div><strong>{item.school_name_snapshot} · {item.award_year}</strong><small>{item.learner_name_snapshot} · Rank #{item.award_rank} · {Number(item.xp_total_snapshot).toLocaleString()} XP at cutoff · EMIS {item.school_source_version||'source year unavailable'}</small><small>{BENEFITS[item.award_rank]} · Expires {new Date(item.award_expires_at).toLocaleDateString()}</small></div><span className={'status-chip '+(item.redeemed_at?'status-published':'status-in_review')}>{item.redeemed_at?'Redeemed':'Awaiting redemption'}</span></article>)}</div>:<div className="draft-empty"><Crown size={22}/><strong>No annual awards recorded yet</strong><span>The 2026 awards will be generated after the 20 December cutoff and once all 993 EMIS records are source-verified.</span></div>}
    </section>
    <footer className="page-footer"><span>STUDYSPACE MONITOR · ANNUAL AWARDS</span><span>Official XP snapshot · account-bound QR codes · single-use redemption</span></footer>
  </div>
}
