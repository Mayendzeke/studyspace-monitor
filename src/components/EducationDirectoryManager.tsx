import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Building2, BookOpen, Download, FileUp, Search, ShieldCheck } from 'lucide-react'
import * as pdfjs from 'pdfjs-dist'
import { inferPrivateSchoolLevel, parseEmisSectionHeading } from '../lib/emisSchoolClassification'
import './EducationDirectoryManager.css'

pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()

type Institution = { id:string; name:string; normalized_name:string; institution_type:string; region:string|null; town:string|null; postal_address:string|null; telephone:string|null; mobile_phone:string|null; registration_status:string|null; source_url:string|null; source_title:string|null; source_version:string|null; verification_status:string; metadata?:Record<string,unknown>|null }
type Offering = { id:string; authority_name:string; curriculum_name:string; qualification_level:string; grade_or_form:string|null; subject_name:string; course_name:string|null; module_code:string|null; source_url:string; source_type:string; verification_status:string }

const EMIS_URL='https://www.emis.co.sz/wp-content/uploads/2025/04/SCHOOLS-LIST-2024.pdf'
const EMIS_2025_SURVEY_URL='https://www.emis.co.sz/wp-content/uploads/2025/05/2025-REPORT_16TH-DAY-SCHOOL-SURVEY-.pdf'
const ESHEC_URL='https://eshec.org.sz/wp-content/uploads/2026/08/ESHEC-HEI-List-Aug-2026_Final_V8.pdf'
const EXPECTED_EMIS_SCHOOL_COUNT=993
const EXPECTED_EMIS_HIGH_SCHOOL_COUNT=323
const EXPECTED_EMIS_PRIMARY_SCHOOL_COUNT=670
const EXPECTED_EMIS_REGION_COUNTS={
  Hhohho:{publicPrimary:163,publicHigh:73,privatePrimary:16,privateHigh:5},
  Lubombo:{publicPrimary:134,publicHigh:70,privatePrimary:6,privateHigh:2},
  Manzini:{publicPrimary:168,publicHigh:76,privatePrimary:39,privateHigh:22},
  Shiselweni:{publicPrimary:142,publicHigh:71,privatePrimary:2,privateHigh:4},
} as const
const EMIS_2024_REGION_SUMMARY=[
  {region:'Hhohho',publicPrimary2023:162,publicHigh2023:73,privatePrimary2023:19,privateHigh2023:7,publicPrimary:163,publicHigh:73,privatePrimary:16,privateHigh:5},
  {region:'Lubombo',publicPrimary2023:133,publicHigh2023:68,privatePrimary2023:5,privateHigh2023:3,publicPrimary:134,publicHigh:70,privatePrimary:6,privateHigh:2},
  {region:'Manzini',publicPrimary2023:168,publicHigh2023:75,privatePrimary2023:38,privateHigh2023:23,publicPrimary:168,publicHigh:76,privatePrimary:39,privateHigh:22},
  {region:'Shiselweni',publicPrimary2023:142,publicHigh2023:70,privatePrimary2023:2,privateHigh2023:4,publicPrimary:142,publicHigh:71,privatePrimary:2,privateHigh:4},
] as const
const normalizeInstitutionName=(value:string)=>value.trim().toLocaleLowerCase().replace(/\s+/g,' ')
const institutionForNormalizedName=(name:string,items:Institution[])=>items.find(item=>item.normalized_name===name)
type EmisPdfRow = { code:string; name:string; region:string|null; educationLevel:'primary_school'|'secondary_school'|'combined_school'|null; ownership:'private'|'non_private'; postalAddress:string|null; town:string|null; telephone:string|null; cellPhone:string|null; inkhundla:string|null; schoolType:string|null; urbanRural:string|null }

type EmisUnresolvedPrivateRow={name:string;region:string|null;code:string|null}
const csvExportCell=(value:unknown)=>'"'+String(value??'').replace(/"/g,'""')+'"'
function buildEmisReconciliationCsv(rows:EmisPdfRow[]){
  const headers=['source_row_id','school_code','name','source_display_name','institution_type','region','ownership','postal_address','town','telephone','mobile_phone','inkhundla','school_type','urban_rural','import_candidate_for_review','include_in_993_register','review_note']
  const body=rows.map((row,index)=>['EMIS-2023-24-'+String(index+1).padStart(4,'0'),row.code,row.name,row.name,row.educationLevel||'',row.region||'',row.ownership,row.postalAddress||'',row.town||'',row.telephone||'',row.cellPhone||'',row.inkhundla||'',row.schoolType||'',row.urbanRural||'','yes','','Retained as an EMIS source candidate. Individual inclusion in the 993 summary and current operating status are not confirmed; administrator review required.'])
  return '\uFEFF'+[headers,...body].map(row=>row.map(csvExportCell).join(',')).join('\r\n')
}

function buildEmisCandidateReviewCsv(rows:Institution[]){
  const headers=['source_row_id','school_code','name','source_display_name','institution_type','region','ownership','postal_address','town','telephone','mobile_phone','inkhundla','school_type','urban_rural','import_candidate_for_review','include_in_993_register','review_note','source_reconciliation_status','source_reconciliation_reason','historical_emis_source_status','historical_emis_source_year','historical_emis_source_url']
  const sorted=[...rows].sort((a,b)=>String(a.metadata?.source_row_id||'').localeCompare(String(b.metadata?.source_row_id||'')))
  const body=sorted.map(item=>{
    const metadata=item.metadata||{}
    const decision=metadata.include_in_993_register
    return [metadata.source_row_id,metadata.school_code,item.name,metadata.source_display_name||item.name,item.institution_type,item.region,metadata.ownership,item.postal_address,item.town,item.telephone,item.mobile_phone,metadata.inkhundla,metadata.school_type,metadata.urban_rural,'yes',decision===true?'yes':decision===false?'no':'',metadata.review_note,metadata.source_reconciliation_status,metadata.source_reconciliation_reason,metadata.historical_emis_source_status,metadata.historical_emis_source_year,metadata.historical_emis_source_url]
  })
  return '\uFEFF'+[headers,...body].map(row=>row.map(csvExportCell).join(',')).join('\r\n')
}
async function readEmisSchoolPdf(file:File,onProgress:(message:string)=>void):Promise<{rows:EmisPdfRow[];unresolvedPrivateRows:EmisUnresolvedPrivateRow[]}> {
  const bytes=new Uint8Array(await file.arrayBuffer())
  const pdf=await pdfjs.getDocument({data:bytes}).promise
  const all:EmisPdfRow[]=[]
  const unresolvedPrivateRows:EmisUnresolvedPrivateRow[]=[]
  let currentRegion:string|null=null
  let currentEducationLevel:EmisPdfRow['educationLevel']=null
  let currentOwnership:EmisPdfRow['ownership']='non_private'
  let headerX:{code:number;name:number;address:number;town:number;telephone:number;cell:number;inkhundla:number;type:number;urban:number}|null=null
  for(let pageNumber=1;pageNumber<=pdf.numPages;pageNumber++){
    onProgress('Reading official EMIS directory page '+pageNumber+' of '+pdf.numPages+'…')
    const page=await pdf.getPage(pageNumber)
    const content=await page.getTextContent()
    const items=content.items.filter((item:any)=>typeof item.str==='string'&&item.str.trim()).map((item:any)=>({str:String(item.str).trim(),x:Number(item.transform?.[4]||0),y:Number(item.transform?.[5]||0)}))
    const grouped=new Map<number,typeof items>()
    for(const item of items){const y=Math.round(item.y*2)/2;const line=grouped.get(y)||[];line.push(item);grouped.set(y,line)}
    const lines=[...grouped.entries()].sort((a,b)=>b[0]-a[0]).map(([,line])=>line.sort((a,b)=>a.x-b.x))
    const header=lines.find(line=>/sch\.?\s*code/i.test(line.map(i=>i.str).join(' '))&&/sch\.?\s*name/i.test(line.map(i=>i.str).join(' ')))
    if(header){
      const xOf=(pattern:RegExp)=>header.find(i=>pattern.test(i.str))?.x
      const code=xOf(/code/i),name=xOf(/name/i),address=xOf(/postal|address/i),town=xOf(/town/i),telephone=xOf(/telephone/i),cell=xOf(/cell[ _-]?phone/i),ink=xOf(/inkhundla/i),type=xOf(/type/i),urban=xOf(/urban/i)
      if([code,name,address,town,telephone,cell,ink,type,urban].every(x=>typeof x==='number'))headerX={code:code!,name:name!,address:address!,town:town!,telephone:telephone!,cell:cell!,inkhundla:ink!,type:type!,urban:urban!}
    }
    if(!headerX)continue
    const edges=[(headerX.code+headerX.name)/2,(headerX.name+headerX.address)/2,(headerX.address+headerX.town)/2,(headerX.town+headerX.telephone)/2,(headerX.telephone+headerX.cell)/2,(headerX.cell+headerX.inkhundla)/2,(headerX.inkhundla+headerX.type)/2,(headerX.type+headerX.urban)/2]
    let current:EmisPdfRow|null=null
    const cells=(line:typeof items)=>{const values=["","","","","","","","",""];for(const item of line){const col=edges.findIndex(edge=>item.x<edge);const index=col<0?8:col;values[index]=(values[index]+" "+item.str).trim()}return values}
    for(const line of lines){
      const heading=line.map(item=>item.str).join(' ').replace(/\s+/g,' ').trim()
      if(/sch\.?\s*code/i.test(heading)&&/sch\.?\s*name/i.test(heading))continue
      const section=parseEmisSectionHeading(heading)
      if(section){
        currentRegion=section.region
        currentEducationLevel=section.educationLevel
        currentOwnership=section.ownership
        continue
      }
      const values=cells(line)
      const codeMatch=values[0].match(/\b(\d{3,4})\b/)
      const candidateName=values[1].trim()
      const looksLikeSchoolName=candidateName.length>=9&&/\b(primary|high|secondary|school|academy|college|centre|pr\.?)\s*$/i.test(candidateName)
      const privateLevel=currentOwnership==='private'?inferPrivateSchoolLevel(candidateName):null
      const rowEducationLevel=currentOwnership==='private'?privateLevel:currentEducationLevel
      const unresolvedName=candidateName||`School code ${codeMatch?.[1]||'unknown'} (name missing)`
      if(codeMatch){
        if(current?.name)all.push(current)
        if(currentOwnership==='private'&&!privateLevel)unresolvedPrivateRows.push({name:unresolvedName,region:currentRegion,code:codeMatch[1].padStart(4,'0')})
        current={code:codeMatch[1].padStart(4,"0"),name:candidateName,region:currentRegion,educationLevel:rowEducationLevel,ownership:currentOwnership,postalAddress:values[2].trim()||null,town:values[3].trim()||null,telephone:values[4].trim()||null,cellPhone:values[5].trim()||null,inkhundla:values[6].trim()||null,schoolType:values[7].trim()||null,urbanRural:values[8].trim()||null}
      }else if(values[1]&&looksLikeSchoolName){
        if(current?.name)all.push(current)
        if(currentOwnership==='private'&&!privateLevel)unresolvedPrivateRows.push({name:candidateName,region:currentRegion,code:null})
        current={code:"",name:candidateName,region:currentRegion,educationLevel:rowEducationLevel,ownership:currentOwnership,postalAddress:values[2].trim()||null,town:values[3].trim()||null,telephone:values[4].trim()||null,cellPhone:values[5].trim()||null,inkhundla:values[6].trim()||null,schoolType:values[7].trim()||null,urbanRural:values[8].trim()||null}
      }else if(current){
        if(values[1])current.name=[current.name,values[1]].filter(Boolean).join(' ').trim()
        if(values[2])current.postalAddress=[current.postalAddress,values[2]].filter(Boolean).join(' ').trim()
        if(values[3])current.town=[current.town,values[3]].filter(Boolean).join(' ').trim()
        if(values[4])current.telephone=[current.telephone,values[4]].filter(Boolean).join(' ').trim()
        if(values[5])current.cellPhone=[current.cellPhone,values[5]].filter(Boolean).join(' ').trim()
        if(values[6])current.inkhundla=[current.inkhundla,values[6]].filter(Boolean).join(' ').trim()
        if(values[7])current.schoolType=[current.schoolType,values[7]].filter(Boolean).join(' ').trim()
        if(values[8])current.urbanRural=[current.urbanRural,values[8]].filter(Boolean).join(' ').trim()
      }
    }
    if(current?.name)all.push(current)
  }
  const unique=new Map<string,EmisPdfRow>()
  for(const row of all){
    const name=row.name.replace(/\s+/g,' ').trim()
    if(!name)continue
    const key=row.code?"CODE:"+row.code:"NAME:"+normalizeInstitutionName(name)
    unique.set(key,{...row,name})
  }
  return {rows:[...unique.values()],unresolvedPrivateRows:[...new Map(unresolvedPrivateRows.map(row=>[`${row.region||''}|${row.code||''}|${normalizeInstitutionName(row.name)}`,row])).values()]}
}

const csvRows=(input:string):string[][]=>{
  const rows:string[][]=[];let row:string[]=[];let field='';let quoted=false;
  for(let i=0;i<input.length;i++){const ch=input[i];
    if(ch==='"'&&quoted&&input[i+1]==='"'){field+='"';i++}
    else if(ch==='"')quoted=!quoted;
    else if(ch===','&&!quoted){row.push(field.trim());field=''}
    else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&input[i+1]==='\n')i++;row.push(field.trim());field='';if(row.some(value=>value.length))rows.push(row);row=[]}
    else field+=ch;
  }
  row.push(field.trim());if(row.some(value=>value.length))rows.push(row);return rows;
}
const normalizeInstitutionType=(value:string)=>{
  const v=value.trim().toLowerCase().replace(/[ -]+/g,'_');
  if(['primary','primary_school','primary_school_only'].includes(v))return 'primary_school';
  if(['secondary','high_school','secondary_school'].includes(v))return 'secondary_school';
  if(['combined','combined_school'].includes(v))return 'combined_school';
  if(v.includes('university'))return 'university';
  if(v.includes('tvet')||v.includes('vocational')||v.includes('technical'))return 'tvet';
  if(v.includes('college'))return 'college';
  if(v.includes('adult'))return 'adult_learning';
  return ['primary_school','secondary_school','combined_school','university','college','tvet','adult_learning','other'].includes(v)?v:'other';
}

const normalizeEmisCandidateType=(name:string,value:string)=>{
  const normalized=normalizeInstitutionType(value)
  // A source row explicitly named as a college is retained as a post-school institution,
  // not counted as a primary or high school and never auto-accepted into the 993 register.
  return normalized==='other'&&/\bcollege\b/i.test(name)?'college':normalized
}

export default function EducationDirectoryManager(){
  const [view,setView]=useState<'institutions'|'curriculum'>('institutions')
  const [institutions,setInstitutions]=useState<Institution[]>([])
  const [offerings,setOfferings]=useState<Offering[]>([])
  const [query,setQuery]=useState('')
  const [searchInput,setSearchInput]=useState('')
  const [institutionFilter,setInstitutionFilter]=useState<string>('all')
  const [regionFilter,setRegionFilter]=useState('all')
  const [townFilter,setTownFilter]=useState('all')
  const [groupBy,setGroupBy]=useState<'region'|'type'>('region')
  const [ownershipFilter,setOwnershipFilter]=useState('all')
  const [batchReviewNote,setBatchReviewNote]=useState('')
  const [batchReviewBusy,setBatchReviewBusy]=useState(false)
  const [loading,setLoading]=useState(true)
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [emisReconciliationCsv,setEmisReconciliationCsv]=useState<string|null>(null)
  const [institutionName,setInstitutionName]=useState('')
  const [institutionType,setInstitutionType]=useState('primary_school')
  const [region,setRegion]=useState('')
  const [town,setTown]=useState('')
  const [postalAddress,setPostalAddress]=useState('')
  const [telephone,setTelephone]=useState('')
  const [mobilePhone,setMobilePhone]=useState('')
  const [offeringName,setOfferingName]=useState('')
  const [offeringCurriculum,setOfferingCurriculum]=useState('')
  const [offeringLevel,setOfferingLevel]=useState('Primary')
  const [offeringGrade,setOfferingGrade]=useState('')
  const [offeringCode,setOfferingCode]=useState('')
  const [offeringAuthority,setOfferingAuthority]=useState('Ministry of Education and Training')
  const [offeringUrl,setOfferingUrl]=useState('')

  const load=async()=>{
    if(!supabase){setNotice('Connect the Monitor database to manage the education directory.');setLoading(false);return}
    setLoading(true)
    const [a,a2,b]=await Promise.all([
      supabase.from('studyspace_institutions').select('id,name,normalized_name,institution_type,region,town,postal_address,telephone,mobile_phone,registration_status,source_url,source_title,source_version,verification_status,metadata').eq('country','Eswatini').order('name').range(0,999),
      supabase.from('studyspace_institutions').select('id,name,normalized_name,institution_type,region,town,registration_status,source_url,source_title,source_version,verification_status,metadata').eq('country','Eswatini').order('name').range(1000,1999),
      supabase.from('studyspace_curriculum_offerings').select('id,authority_name,curriculum_name,qualification_level,grade_or_form,subject_name,course_name,module_code,source_url,source_type,verification_status').eq('country','Eswatini').order('curriculum_name')
    ])
    if(a.error||a2.error||b.error)setNotice(a.error?.message||a2.error?.message||b.error?.message||'The directory could not be loaded.')
    else{setInstitutions([...(a.data||[]),...(a2.data||[])] as Institution[]);setOfferings((b.data||[]) as Offering[])}
    setLoading(false)
  }
  useEffect(()=>{void load()},[])

  const schoolInstitutions=institutions.filter(item=>['primary_school','secondary_school','combined_school'].includes(item.institution_type))
  const emisCandidateInstitutions=institutions.filter(item=>item.metadata?.dataset==='emis_school_directory_candidates')
  const officialSchoolInstitutions=schoolInstitutions.filter(item=>item.metadata?.dataset==='emis_school_directory')
  const nonCandidateSchoolInstitutions=schoolInstitutions.filter(item=>item.metadata?.dataset!=='emis_school_directory_candidates')
  const schoolCoverage=officialSchoolInstitutions.length?officialSchoolInstitutions:nonCandidateSchoolInstitutions
  const primarySchoolCount=schoolCoverage.filter(item=>item.institution_type==='primary_school').length
  const highSchoolCount=schoolCoverage.filter(item=>item.institution_type==='secondary_school').length
  const remainingHighSchoolNames=Math.max(0,EXPECTED_EMIS_HIGH_SCHOOL_COUNT-highSchoolCount)
  const remainingPrimarySchoolNames=Math.max(0,EXPECTED_EMIS_PRIMARY_SCHOOL_COUNT-primarySchoolCount)
  const remainingSchoolNames=Math.max(0,EXPECTED_EMIS_SCHOOL_COUNT-schoolCoverage.length)
  const availableRegions=useMemo(()=>[...new Set(institutions.map(item=>item.region?.trim()).filter((value):value is string=>Boolean(value)))].sort((a,b)=>a.localeCompare(b)),[institutions])
  const availableTowns=useMemo(()=>[...new Set(institutions.filter(item=>regionFilter==='all'||item.region?.trim()===regionFilter).map(item=>item.town?.trim()).filter((value):value is string=>Boolean(value)))].sort((a,b)=>a.localeCompare(b)),[institutions,regionFilter])
  const filteredInstitutions=useMemo(()=>institutions.filter(item=>
    (institutionFilter==='all'||item.institution_type===institutionFilter)
    &&(regionFilter==='all'||item.region?.trim()===regionFilter)
    &&(townFilter==='all'||item.town?.trim()===townFilter)
    &&(ownershipFilter==='all'||(ownershipFilter==='private'&&String(item.metadata?.ownership||'').trim().toLowerCase()==='private')||(ownershipFilter==='non_private'&&String(item.metadata?.ownership||'').trim().toLowerCase()==='non_private'))
    &&[item.name,item.institution_type,item.region,item.town,item.postal_address,item.telephone,item.mobile_phone,item.registration_status,JSON.stringify(item.metadata||{})].join(' ').toLowerCase().includes(query.toLowerCase())
  ),[institutions,query,institutionFilter,regionFilter,townFilter,ownershipFilter])
  const groupedInstitutions=useMemo(()=>{
    const groups=new Map<string,Institution[]>()
    for(const item of filteredInstitutions){
      const label=groupBy==='region'?(item.region?.trim()||'Location not recorded'):item.institution_type.replace(/_/g,' ').replace(/\b\w/g,value=>value.toUpperCase())
      groups.set(label,[...(groups.get(label)||[]),item])
    }
    return [...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([label,items])=>({label,items:items.sort((a,b)=>a.name.localeCompare(b.name))}))
  },[filteredInstitutions,groupBy])
  const candidateReviewCounts=useMemo(()=>{
    const candidates=institutions.filter(item=>item.metadata?.dataset==='emis_school_directory_candidates')
    const included=candidates.filter(item=>item.metadata?.include_in_993_register===true).length
    const excluded=candidates.filter(item=>item.metadata?.include_in_993_register===false).length
    const primarySource=candidates.filter(item=>item.institution_type==='primary_school').length
    const highSource=candidates.filter(item=>item.institution_type==='secondary_school').length
    const collegeSource=candidates.filter(item=>item.institution_type==='college').length
    const unclassified=candidates.filter(item=>!['primary_school','secondary_school','college'].includes(item.institution_type)).length
    const sourceMismatchRows=candidates.filter(item=>item.metadata?.source_reconciliation_status==='not_found_in_ministry_pdf')
    const sourceMismatchUndecided=sourceMismatchRows.filter(item=>item.metadata?.include_in_993_register!=='false').length
    return {
      total:candidates.length,
      included,
      excluded,
      undecided:candidates.length-included-excluded,
      primary:candidates.filter(item=>item.metadata?.include_in_993_register===true&&item.institution_type==='primary_school').length,
      high:candidates.filter(item=>item.metadata?.include_in_993_register===true&&item.institution_type==='secondary_school').length,
      primarySource,
      highSource,
      collegeSource,
      unclassified,
      sourceMismatchTotal:sourceMismatchRows.length,
      sourceMismatchUndecided
    }
  },[institutions])
  const candidateRegionReconciliation=useMemo(()=>EMIS_2024_REGION_SUMMARY.map(summary=>{
    const rows=institutions.filter(item=>item.metadata?.dataset==='emis_school_directory_candidates'&&item.region===summary.region)
    const sourceMismatchRows=rows.filter(item=>item.metadata?.source_reconciliation_status==='not_found_in_ministry_pdf')
    const ministryListedCandidates=rows.filter(item=>item.metadata?.source_reconciliation_status!=='not_found_in_ministry_pdf')
    const nonPrivateRows=ministryListedCandidates.filter(item=>item.metadata?.ownership==='non_private')
    const privateRows=ministryListedCandidates.filter(item=>item.metadata?.ownership==='private')
    const nonPrivatePrimarySource=nonPrivateRows.filter(item=>item.institution_type==='primary_school').length
    const nonPrivateHighSource=nonPrivateRows.filter(item=>item.institution_type==='secondary_school').length
    const privatePrimarySource=privateRows.filter(item=>item.institution_type==='primary_school').length
    const privateHighSource=privateRows.filter(item=>item.institution_type==='secondary_school').length
    const college=rows.filter(item=>item.institution_type==='college').length
    const unclassified=rows.filter(item=>!['primary_school','secondary_school','college'].includes(item.institution_type)).length
    const sourceMismatch=sourceMismatchRows.length
    return {...summary,nonPrivatePrimarySource,nonPrivateHighSource,privatePrimarySource,privateHighSource,college,unclassified,sourceMismatch}
  }),[institutions])
  const filteredCandidateRows=useMemo(()=>filteredInstitutions.filter(item=>item.metadata?.dataset==='emis_school_directory_candidates'&&item.verification_status==='needs_review'&&Boolean(item.metadata?.source_row_id)&&item.metadata?.source_reconciliation_status!=='not_found_in_ministry_pdf'&&item.metadata?.include_in_993_register!==true&&item.metadata?.include_in_993_register!==false),[filteredInstitutions])
  const canFinalizeEmisRegister=candidateReviewCounts.total===1006&&candidateReviewCounts.undecided===0&&candidateReviewCounts.sourceMismatchUndecided===0&&candidateReviewCounts.included===993&&candidateReviewCounts.excluded===13&&candidateReviewCounts.primary===670&&candidateReviewCounts.high===323

  const downloadEmisCandidateReviewSheet=()=>{
    const candidates=institutions.filter(item=>item.metadata?.dataset==='emis_school_directory_candidates')
    if(candidates.length!==1006){setNotice('The review sheet is unavailable until all 1,006 EMIS source candidates are loaded. Refresh the directory and try again.');return}
    const blob=new Blob([buildEmisCandidateReviewCsv(candidates)],{type:'text/csv;charset=utf-8'})
    const url=URL.createObjectURL(blob)
    const link=document.createElement('a')
    link.href=url
    link.download='study-space-emis-1006-row-review.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(()=>URL.revokeObjectURL(url),1000)
    setNotice('Downloaded the complete 1,006-row EMIS review sheet. Preserve every source row, enter yes or no for every inclusion decision, and add a review note before importing the completed sheet.')
  }

  const applyCandidateBatchDecision=async(include:boolean,rows:Institution[]=filteredCandidateRows)=>{
    if(!supabase||!rows.length)return
    if(batchReviewNote.trim().length<5){setNotice('Add a short reason (at least 5 characters) for this individual or group decision.');return}
    const blockedInclude=include&&rows.some(item=>item.metadata?.source_reconciliation_status==='not_found_in_ministry_pdf')
    if(blockedInclude){setNotice('This candidate is not present in the official Ministry PDF. An administrator must verify it against another authoritative register before it can be included. It is excluded from group review.');return}
    const sourceIds=[...new Set(rows.map(item=>String(item.metadata?.source_row_id)).filter(Boolean))]
    if(!sourceIds.length)return
    setBatchReviewBusy(true)
    try{
      const {data,error}=await supabase.rpc('review_studyspace_emis_candidates_batch',{p_source_row_ids:sourceIds,p_include:include,p_review_note:batchReviewNote.trim()})
      if(error)throw error
      setInstitutions(current=>current.map(item=>{
        const sourceId=String(item.metadata?.source_row_id||'')
        if(!sourceIds.includes(sourceId)||item.metadata?.dataset!=='emis_school_directory_candidates')return item
        return {...item,metadata:{...(item.metadata||{}),include_in_993_register:include,review_note:batchReviewNote.trim(),batch_reviewed_at:new Date().toISOString()}}
      }))
      setNotice((Number(data)||sourceIds.length)+' source rows marked '+(include?'include':'exclude')+'. The review decision is saved; no school is published until the exact 993-register check passes.')
      setBatchReviewNote('')
    }catch(reason){
      setNotice(reason instanceof Error?reason.message:'The group review could not be saved. No rows were changed.')
    }finally{setBatchReviewBusy(false)}
  }
  const finalizeEmisRegister=async()=>{
    if(!supabase||!canFinalizeEmisRegister)return
    setBatchReviewBusy(true)
    try{
      const {data,error}=await supabase.rpc('finalize_studyspace_emis_national_register')
      if(error)throw error
      setInstitutions(current=>current.map(item=>{
        if(item.metadata?.dataset!=='emis_school_directory_candidates')return item
        if(item.metadata?.include_in_993_register===true)return {
          ...item,
          verification_status:'verified',
          registration_status:'School name and level included in the 2023/2024 EMIS national register; current operating status has not been independently confirmed.',
          metadata:{...(item.metadata||{}),dataset:'emis_school_directory',accepted_in_993_register:true,active_status_individually_confirmed:false}
        }
        return {...item,registration_status:'Source candidate excluded from the accepted 993-row register after administrator reconciliation; current operating status remains unconfirmed.',metadata:{...(item.metadata||{}),accepted_in_993_register:false,active_status_individually_confirmed:false}}
      }))
      const result=typeof data==='string'?JSON.parse(data):data
      setNotice('National register finalised: '+(result?.accepted??993)+' schools accepted ('+(result?.primary??670)+' primary, '+(result?.high_secondary??323)+' high/secondary); '+(result?.excluded_preserved??13)+' source candidates preserved in review. Current operating status is not implied.')
    }catch(reason){
      setNotice(reason instanceof Error?reason.message:'The national register could not be finalised. No institutions were changed.')
    }finally{setBatchReviewBusy(false)}
  }

  const filteredOfferings=useMemo(()=>offerings.filter(item=>[item.authority_name,item.curriculum_name,item.qualification_level,item.grade_or_form,item.subject_name,item.course_name,item.module_code].join(' ').toLowerCase().includes(query.toLowerCase())),[offerings,query])

  const updateInstitutionStatus=async(item:Institution,status:string)=>{
    if(!supabase||item.metadata?.dataset==='emis_school_directory_candidates')return
    setBusy(true)
    const {error}=await supabase.from('studyspace_institutions').update({verification_status:status,source_checked_at:new Date().toISOString()}).eq('id',item.id)
    if(error)setNotice(error.message);else{setInstitutions(rows=>rows.map(row=>row.id===item.id?{...row,verification_status:status}:row));setNotice('Institution verification status updated.')}
    setBusy(false)
  }
  const updateOfferingStatus=async(item:Offering,status:string)=>{
    if(!supabase)return;setBusy(true)
    const {error}=await supabase.from('studyspace_curriculum_offerings').update({verification_status:status,verified_at:status==='verified'?new Date().toISOString():null,last_checked_at:new Date().toISOString()}).eq('id',item.id)
    if(error)setNotice(error.message);else{setOfferings(rows=>rows.map(row=>row.id===item.id?{...row,verification_status:status}:row));setNotice('Curriculum offering status updated.')}
    setBusy(false)
  }
  const addInstitution=async()=>{
    if(!supabase||!institutionName.trim())return
    setBusy(true)
    const isSchool=['primary_school','secondary_school','combined_school'].includes(institutionType)
    const institutionNameValue=institutionName.trim()
    const {data,error}=await supabase.from('studyspace_institutions').insert({
      country:'Eswatini',name:institutionNameValue,institution_type:institutionType,region:region.trim()||null,town:town.trim()||null,postal_address:postalAddress.trim()||null,telephone:telephone.trim()||null,mobile_phone:mobilePhone.trim()||null,
      authority_name:isSchool?'Ministry of Education and Training':'ESHEC',
      registration_status:'Awaiting source confirmation',
      source_url:isSchool?EMIS_URL:ESHEC_URL,
      source_title:isSchool?'Eswatini Schools List 2023/2024':'ESHEC Higher Education Institution List – August 2026',
      source_version:isSchool?'2023/2024':'10 August 2026',
      verification_status:'pending_verification',
      notes:'Added in Monitor directory. Confirm exact name and current registration status against the source before publishing.'
    }).select('id,name,normalized_name,institution_type,region,town,registration_status,source_url,source_title,source_version,verification_status,metadata').single()
    if(error)setNotice(error.message);else{setInstitutions(rows=>[...rows,data as Institution].sort((a,b)=>a.name.localeCompare(b.name)));setInstitutionName('');setRegion('');setTown('');setPostalAddress('');setTelephone('');setMobilePhone('');setNotice('Institution added as pending verification.')}
    setBusy(false)
  }
  const addOffering=async()=>{
    if(!supabase||!offeringName.trim()||!offeringCurriculum.trim()||!offeringUrl.trim())return
    setBusy(true)
    const {data,error}=await supabase.from('studyspace_curriculum_offerings').insert({
      country:'Eswatini',authority_name:offeringAuthority.trim()||'Ministry of Education and Training',
      curriculum_name:offeringCurriculum.trim(),qualification_level:offeringLevel,grade_or_form:offeringGrade.trim()||null,
      subject_name:offeringName.trim(),course_name:offeringLevel==='Tertiary'?offeringName.trim():null,
      module_code:offeringCode.trim()||null,module_name:offeringName.trim(),language:'English',
      syllabus_title:'Administrator-submitted curriculum reference',syllabus_version:'Pending source review',
      source_url:offeringUrl.trim(),source_type:'other',verification_status:'pending_verification',
      metadata:{added_from_monitor:true}
    }).select('id,authority_name,curriculum_name,qualification_level,grade_or_form,subject_name,course_name,module_code,source_url,source_type,verification_status').single()
    if(error)setNotice(error.message);else{setOfferings(rows=>[data as Offering,...rows]);setOfferingName('');setOfferingCode('');setOfferingUrl('');setNotice('Curriculum offering added as pending verification.')}
    setBusy(false)
  }
  const importEmisPdf=async(file?:File)=>{
    if(!supabase||!file)return
    setBusy(true);setNotice('Preparing the official EMIS PDF…')
    try{
      const parsed=await readEmisSchoolPdf(file,setNotice)
      const rows=parsed.rows
      setEmisReconciliationCsv(buildEmisReconciliationCsv(rows))
      const primarySchoolRows=rows.filter(row=>row.educationLevel==='primary_school').length
      const highSchoolRows=rows.filter(row=>row.educationLevel==='secondary_school').length
      const regionalAudit=Object.entries(EXPECTED_EMIS_REGION_COUNTS).map(([region,expected])=>{
        const actual=rows.filter(row=>row.region===region)
        const publicPrimary=actual.filter(row=>row.ownership==='non_private'&&row.educationLevel==='primary_school').length
        const publicHigh=actual.filter(row=>row.ownership==='non_private'&&row.educationLevel==='secondary_school').length
        const privatePrimary=actual.filter(row=>row.ownership==='private'&&row.educationLevel==='primary_school').length
        const privateHigh=actual.filter(row=>row.ownership==='private'&&row.educationLevel==='secondary_school').length
        const matches=publicPrimary===expected.publicPrimary&&publicHigh===expected.publicHigh&&privatePrimary===expected.privatePrimary&&privateHigh===expected.privateHigh
        return {region,publicPrimary,publicHigh,privatePrimary,privateHigh,expected,matches}
      })
      const regionalMismatch=regionalAudit.filter(item=>!item.matches)
      if(rows.length!==EXPECTED_EMIS_SCHOOL_COUNT||primarySchoolRows!==EXPECTED_EMIS_PRIMARY_SCHOOL_COUNT||highSchoolRows!==EXPECTED_EMIS_HIGH_SCHOOL_COUNT||parsed.unresolvedPrivateRows.length>0||regionalMismatch.length>0){
        const regionalText=regionalAudit.map(item=>`${item.region}: public P ${item.publicPrimary}/${item.expected.publicPrimary}, H ${item.publicHigh}/${item.expected.publicHigh}; private P ${item.privatePrimary}/${item.expected.privatePrimary}, H ${item.privateHigh}/${item.expected.privateHigh}`).join(' | ')
        const unresolvedText=parsed.unresolvedPrivateRows.length?parsed.unresolvedPrivateRows.map(row=>`${row.region||'Unknown region'}: ${row.name}${row.code?` [${row.code}]`:''}`).join('; '):'none'
        throw new Error(`EMIS reconciliation stopped before saving. Parsed ${rows.length}/993 unique school rows (${primarySchoolRows}/670 primary; ${highSchoolRows}/323 high; ${parsed.unresolvedPrivateRows.length} private entries unclassified). Regional audit: ${regionalText}. Private entries needing a level decision: ${unresolvedText}. No records were imported. The source list must reconcile to its national and regional totals before the upsert is allowed.`)
      }
      const records=rows.map(row=>{
        const name=row.code==='0244'?"Setsembiso Sebunye Bahá'í High School":row.name.trim()
        const normalizedName=normalizeInstitutionName(name)+(row.code?' [emis:'+row.code.toLowerCase()+']':'')
        const existing=institutionForNormalizedName(normalizedName,institutions)
        const level=row.educationLevel||(/primary/i.test(name)?'primary_school':/(\bhigh\b|secondary)/i.test(name)?'secondary_school':/combined/i.test(name)?'combined_school':'other')
        return {country:'Eswatini',name,institution_type:level,region:row.region,town:row.town,postal_address:row.postalAddress,telephone:row.telephone,mobile_phone:row.cellPhone,
          registration_status:'Name listed in EMIS 2023/2024; current operating status is not individually confirmed by the 2025 aggregate report',
          authority_name:'Ministry of Education and Training / EMIS',source_url:EMIS_URL,
          source_title:'Eswatini Schools List 2023/2024',source_version:'2023/2024',
          verification_status:'verified',source_checked_at:new Date().toISOString(),
          notes:'Official EMIS listing verifies the school name, source year, region and education level. Confirm current operating status with the Ministry before treating it as active.',
          metadata:{...(existing?.metadata||{}),dataset:'emis_school_directory',school_code:row.code||null,source_display_name:row.name,education_level:level,ownership:row.ownership,inkhundla:row.inkhundla,school_type:row.schoolType,urban_rural:row.urbanRural,source_identity:row.code||null,source_year:'2023/2024',active_status_individually_confirmed:false}}
      })
      setNotice('Saving all '+records.length+' verified EMIS name records…')
      const {error:upsertError}=await supabase.from('studyspace_institutions').upsert(records,{onConflict:'country,normalized_name'})
      if(upsertError)throw upsertError
      setNotice(records.length+' of '+EXPECTED_EMIS_SCHOOL_COUNT+' official EMIS school names imported, including '+highSchoolRows+' high schools and '+primarySchoolRows+' primary schools. Names and classifications are verified against the 2023/2024 register; current operating status remains unconfirmed.')
      await load()
    }catch(reason){setNotice(reason instanceof Error?reason.message:'The EMIS PDF could not be imported.')}
    setBusy(false)
  }

  const importOfficialEmisPdf=async()=>{
    if(!supabase||busy)return
    setBusy(true);setNotice('Securely fetching the official EMIS PDF from the Ministry source…')
    try{
      const {data,error}=await supabase.functions.invoke('fetch-emis-school-directory',{body:{}})
      if(error){
        const context=(error as {context?:Response}).context
        if(context instanceof Response){
          try{
            const payload=await context.clone().json()
            if(typeof payload?.error==='string')throw new Error(payload.error)
          }catch(reason){
            if(reason instanceof Error&&reason.message!=='Unexpected end of JSON input')throw reason
          }
        }
        throw error
      }
      if(!data?.success||typeof data.base64!=='string')throw new Error(data?.error||'The Ministry EMIS PDF could not be fetched.')
      const binary=atob(data.base64)
      const bytes=new Uint8Array(binary.length)
      for(let index=0;index<binary.length;index++)bytes[index]=binary.charCodeAt(index)
      const file=new File([bytes],String(data.fileName||'Eswatini_Schools_List_2023-2024.pdf'),{type:'application/pdf'})
      setBusy(false)
      await importEmisPdf(file)
    }catch(reason){
      setNotice(reason instanceof Error?reason.message:'The Ministry EMIS PDF could not be fetched.')
      setBusy(false)
    }
  }

  const importCsv=async(file?:File)=>{
    if(!supabase||!file)return
    setBusy(true);setNotice('')
    try{
      const rows=csvRows(await file.text())
      if(rows.length<2)throw new Error('The CSV needs a header row and at least one institution.')
      const headers=rows[0].map(value=>value.replace(/^\uFEFF/,'').trim().toLowerCase().replace(/[ -]+/g,'_'))
      const index=(...names:string[])=>headers.findIndex(value=>names.includes(value))
      const nameIndex=index('name','institution_name','school_name')
      const candidateImportIndex=index('import_candidate_for_review','candidate_for_review')
      const candidateImportMode=candidateImportIndex>=0
      const candidateCsvRows=candidateImportMode?rows.slice(1).filter(row=>['yes','true','1','y'].includes((row[candidateImportIndex]||'').trim().toLowerCase())):[]
      const includeInRegisterIndex=index('include_in_993_register','include_in_register')
      const includeFlag=(row:string[])=>{
        const value=includeInRegisterIndex>=0?(row[includeInRegisterIndex]||'').trim().toLowerCase():''
        if(['yes','true','1','y'].includes(value))return true
        if(['no','false','0','n'].includes(value))return false
        return null
      }
      const reviewFlags=candidateImportMode?candidateCsvRows.map(includeFlag):[]
      const hasReviewDecisions=reviewFlags.some(value=>value!==null)
      const selectedCsvRows=candidateImportMode?candidateCsvRows:includeInRegisterIndex>=0?rows.slice(1).filter(row=>includeFlag(row)===true):rows.slice(1)
      const schoolCodeIndex=index('school_code','emis_school_code','code')
      const sourceRowIdIndex=index('source_row_id','emis_source_row_id')
      const ownershipIndex=index('ownership','school_ownership')
      const sourceDisplayNameIndex=index('source_display_name','original_name')
      const inkhundlaIndex=index('inkhundla','inkhundla_name')
      const schoolListTypeIndex=index('school_list_type','emis_school_type','school_type')
      const urbanRuralIndex=index('urban_rural','urbanrural')
      const reviewNoteIndex=index('review_note','reconciliation_note')
      const sourceReconciliationStatusIndex=index('source_reconciliation_status')
      const sourceReconciliationReasonIndex=index('source_reconciliation_reason')
      const historicalEmisSourceStatusIndex=index('historical_emis_source_status')
      const historicalEmisSourceYearIndex=index('historical_emis_source_year')
      const historicalEmisSourceUrlIndex=index('historical_emis_source_url')
      const sourceGroupCountIndex=index('source_group_count')
      const sourceSummaryGroupCountIndex=index('source_summary_group_count')
      const typeIndex=index('institution_type','school_type','type')
      const postalIndex=index('postal_address','postal','address')
      const telephoneIndex=index('telephone','phone','landline')
      const mobileIndex=index('mobile_phone','cell_phone','mobile','cell')
      if(nameIndex<0||typeIndex<0)throw new Error('CSV headers must include name and institution_type.')
      if(candidateImportMode&&(rows.length!==1007||candidateCsvRows.length!==1006))throw new Error('The EMIS review file must contain exactly 1,006 source candidates, each marked yes in import_candidate_for_review. No records were imported.')
      if(candidateImportMode&&hasReviewDecisions&&reviewFlags.some(value=>value===null))throw new Error('Complete the review decision for every source row: use yes for inclusion in the 993 register and no for a row that remains outside it. No records were imported.')
      const records=selectedCsvRows.flatMap(row=>{
        const name=row[nameIndex]?.trim();if(!name)return []
        const type=candidateImportMode?normalizeEmisCandidateType(name||'',row[typeIndex]||'other'):normalizeInstitutionType(row[typeIndex]||'other')
        const isSchool=['primary_school','secondary_school','combined_school'].includes(type)
        const regionValue=row[index('region')]||''
        const townValue=row[index('town')]||''
        const schoolCode=schoolCodeIndex>=0?(row[schoolCodeIndex]||'').trim():''
        const sourceRowId=sourceRowIdIndex>=0?(row[sourceRowIdIndex]||'').trim():''
        const sourceIdentity=schoolCode||sourceRowId||[regionValue,townValue,normalizeInstitutionName(candidateImportMode && sourceRowId ? `${name} ${sourceRowId}` : name)].filter(Boolean).join('-')
        const sourceNormalizedName=normalizeInstitutionName(name)
        // normalized_name is a generated database column. Source identifiers are stored in metadata,
        // and the generated key keeps separate EMIS source rows distinct.
        const normalizedName=(candidateImportMode||isSchool)&&sourceIdentity?sourceNormalizedName+' [emis:'+sourceIdentity.toLowerCase()+']':sourceNormalizedName
        const existing=institutionForNormalizedName(normalizedName,institutions)
        const inclusionDecision=candidateImportMode?includeFlag(row):null
        // CSV decisions are review inputs, never approval authority. The MFA-protected finalisation RPC is the only approval path.
        const isCandidate=candidateImportMode
        const reviewNote=reviewNoteIndex>=0?(row[reviewNoteIndex]||'').trim():''
        return [{country:'Eswatini',name,institution_type:type,region:regionValue||null,town:townValue||null,postal_address:postalIndex>=0?(row[postalIndex]||null):null,telephone:telephoneIndex>=0?(row[telephoneIndex]||null):null,mobile_phone:mobileIndex>=0?(row[mobileIndex]||null):null,
          registration_status:isCandidate?'EMIS 2023/2024 source candidate; inclusion decision is pending MFA-protected finalisation and current operating status is not confirmed':row[index('registration_status')]||'Imported – pending verification',
          authority_name:isCandidate?'Ministry of Education and Training / EMIS':row[index('authority_name')]||(isSchool?'Ministry of Education and Training':'ESHEC'),
          source_url:isCandidate?EMIS_URL:row[index('source_url')]||(isSchool?EMIS_URL:ESHEC_URL),
          source_title:isCandidate?'Eswatini Schools List 2023/2024':'Eswatini Schools List 2023/2024',
          source_version:isCandidate?'2023/2024':isSchool?'2023/2024':'2026',
          verification_status:isCandidate?'needs_review':'pending_verification',source_checked_at:new Date().toISOString(),
          notes:isCandidate?'Source candidate retained in the review queue. Do not mark verified or publish to learners from CSV; the MFA-protected finalisation RPC must validate the complete 1,006-row set. '+reviewNote:'CSV import; verify against the original authority source before publishing.',
          metadata:{...(existing?.metadata||{}),dataset:isCandidate?'emis_school_directory_candidates':isSchool?'emis_school_directory':'manual_directory_csv',source_row_id:sourceRowId||null,school_code:schoolCode||null,source_display_name:sourceDisplayNameIndex>=0?(row[sourceDisplayNameIndex]||name):name,source_normalized_name:sourceNormalizedName,ownership:ownershipIndex>=0?(row[ownershipIndex]||null):null,inkhundla:inkhundlaIndex>=0?(row[inkhundlaIndex]||null):null,school_type:schoolListTypeIndex>=0?(row[schoolListTypeIndex]||null):null,urban_rural:urbanRuralIndex>=0?(row[urbanRuralIndex]||null):null,source_identity:(isSchool||isCandidate)?(sourceIdentity||null):null,source_year:isSchool||isCandidate?'2023/2024':null,include_in_993_register:isCandidate?inclusionDecision:includeInRegisterIndex>=0?true:null,accepted_in_993_register:false,active_status_individually_confirmed:false,review_note:reviewNote||null,source_reconciliation_status:sourceReconciliationStatusIndex>=0?(row[sourceReconciliationStatusIndex]||existing?.metadata?.source_reconciliation_status||null):(existing?.metadata?.source_reconciliation_status||null),source_reconciliation_reason:sourceReconciliationReasonIndex>=0?(row[sourceReconciliationReasonIndex]||existing?.metadata?.source_reconciliation_reason||null):(existing?.metadata?.source_reconciliation_reason||null),historical_emis_source_status:historicalEmisSourceStatusIndex>=0?(row[historicalEmisSourceStatusIndex]||existing?.metadata?.historical_emis_source_status||null):(existing?.metadata?.historical_emis_source_status||null),historical_emis_source_year:historicalEmisSourceYearIndex>=0?(row[historicalEmisSourceYearIndex]||existing?.metadata?.historical_emis_source_year||null):(existing?.metadata?.historical_emis_source_year||null),historical_emis_source_url:historicalEmisSourceUrlIndex>=0?(row[historicalEmisSourceUrlIndex]||existing?.metadata?.historical_emis_source_url||null):(existing?.metadata?.historical_emis_source_url||null),source_group_count:sourceGroupCountIndex>=0?(row[sourceGroupCountIndex]||null):null,source_summary_group_count:sourceSummaryGroupCountIndex>=0?(row[sourceSummaryGroupCountIndex]||null):null,import_candidate_for_review:candidateImportMode}}]
      })
      if(!records.length)throw new Error(candidateImportMode?'No rows marked yes were found in import_candidate_for_review.':'The CSV has no valid institution rows.')
      if(candidateImportMode){
        const ids=new Set(records.map(record=>record.metadata?.source_row_id))
        if(records.length!==1006||ids.size!==1006)throw new Error('The EMIS review file must retain all 1,006 unique source rows. No records were imported.')
        if(!hasReviewDecisions){
          const primary=records.filter(record=>record.institution_type==='primary_school').length
          const high=records.filter(record=>record.institution_type==='secondary_school').length
          const college=records.filter(record=>record.institution_type==='college').length
          const other=records.filter(record=>record.institution_type==='other').length
          if(primary!==674||high!==329||college!==1||other!==2||records.some(record=>record.verification_status!=='needs_review'||record.metadata?.include_in_993_register!==null)){
            throw new Error('The unreviewed source file failed the 1,006-row integrity check (674 primary, 329 high/secondary, 1 college, 2 unclassified). No records were imported.')
          }
        }else{
          const accepted=records.filter(record=>record.metadata?.include_in_993_register===true)
          const primary=accepted.filter(record=>record.institution_type==='primary_school').length
          const high=accepted.filter(record=>record.institution_type==='secondary_school').length
          if(accepted.length!==993||primary!==670||high!==323||records.some(record=>record.metadata?.include_in_993_register===null)){
            throw new Error('The reconciled file must retain all 1,006 source rows, mark every row yes or no, and include exactly 993 accepted schools (670 primary and 323 high/secondary). No records were imported.')
          }
          if(records.filter(record=>record.metadata?.include_in_993_register===false).length!==13){
            throw new Error('Exactly 13 source candidates must remain outside the accepted 993-row register. No records were imported.')
          }
        }
      }else{
        const csvSchoolRows=records.filter(record=>['primary_school','secondary_school','combined_school'].includes(record.institution_type))
        if(csvSchoolRows.length){
          const uniqueSchoolNames=new Set(csvSchoolRows.map(record=>normalizeInstitutionName(record.name)+(record.metadata?.source_identity?' [emis:'+String(record.metadata.source_identity).toLowerCase()+']':'')))
          const csvPrimaryCount=csvSchoolRows.filter(record=>record.institution_type==='primary_school').length
          const csvHighCount=csvSchoolRows.filter(record=>record.institution_type==='secondary_school').length
          if(csvSchoolRows.length!==EXPECTED_EMIS_SCHOOL_COUNT||uniqueSchoolNames.size!==EXPECTED_EMIS_SCHOOL_COUNT||csvPrimaryCount!==EXPECTED_EMIS_PRIMARY_SCHOOL_COUNT||csvHighCount!==EXPECTED_EMIS_HIGH_SCHOOL_COUNT){
            throw new Error('CSV school import stopped before saving. Found '+uniqueSchoolNames.size+' unique school names from '+csvSchoolRows.length+' school rows ('+csvHighCount+'/323 high; '+csvPrimaryCount+'/670 primary). The national school CSV must contain all 993 unique schools with the correct 670/323 split; no records were imported.')
          }
        }
      }
      const {error}=await supabase.from('studyspace_institutions').upsert(records,{onConflict:'country,normalized_name'})
      if(error)throw error
      setNotice(candidateImportMode?'Imported '+records.length+' EMIS source candidates into the review queue. Any yes/no decisions in this CSV are recorded as administrator review inputs only. No candidate is verified or published to learners until the MFA-protected finalisation RPC confirms exactly 993 accepted rows (670 primary, 323 high/secondary) and preserves the 13 excluded candidates. Current operating status is not implied.':records.length+' institutions imported as pending verification.')
      await load()
    }catch(reason){setNotice(reason instanceof Error?reason.message:'The CSV could not be imported.')}
    setBusy(false)
  }

  return <section className="education-directory-manager">
    <header className="education-directory-header"><div><span className="eyebrow">ESWATINI EDUCATION REGISTER</span><h2>Institutions, curricula and programmes</h2><p>Search the verified national institution and curriculum catalogues. New imports remain pending until checked against their authority source.</p></div><button className="subtle-button" onClick={()=>void load()} disabled={loading}><Search size={15}/> Refresh</button></header>
    <div className="education-directory-stats"><article><strong>{institutions.length.toLocaleString()}</strong><span>Institutions in directory</span></article><article><strong>{highSchoolCount.toLocaleString()} / {EXPECTED_EMIS_HIGH_SCHOOL_COUNT}</strong><span>High-school entries / official target</span></article><article><strong>{primarySchoolCount.toLocaleString()} / {EXPECTED_EMIS_PRIMARY_SCHOOL_COUNT}</strong><span>Primary-school entries / official target</span></article><article><strong>{institutions.filter(x=>x.verification_status==='verified').length.toLocaleString()}</strong><span>Verified institution names</span></article><article><strong>{emisCandidateInstitutions.length.toLocaleString()}</strong><span>EMIS source candidates awaiting review</span></article></div>
    <div className="education-directory-tabs"><button className={view==='institutions'?'active':''} onClick={()=>setView('institutions')}><Building2 size={15}/> Institutions</button><button className={view==='curriculum'?'active':''} onClick={()=>setView('curriculum')}><BookOpen size={15}/> Subjects &amp; programmes</button></div>
    <form className="education-directory-search" role="search" onSubmit={event=>{event.preventDefault();setQuery(searchInput.trim())}}>
      <Search size={16}/><input value={searchInput} onChange={event=>setSearchInput(event.target.value)} onKeyDown={event=>{if(event.key==='Escape'){setSearchInput('');setQuery('')}}} placeholder={view==='institutions'?'Search schools, institutions, towns or regions…':'Search subject, syllabus, programme or module code…'} aria-label={view==='institutions'?'Search school, college, university, town or region':'Search subjects and programmes'}/>
      {view==='institutions'&&<>
        <select className="education-directory-filter" aria-label="Filter by institution type" value={institutionFilter} onChange={event=>setInstitutionFilter(event.target.value)}>
          <option value="all">All institution types</option><option value="primary_school">Primary schools</option><option value="secondary_school">High schools</option><option value="combined_school">Combined schools</option><option value="university">Universities</option><option value="college">Colleges</option><option value="tvet">TVET / vocational</option><option value="adult_learning">Adult learning</option><option value="other">Other institutions</option>
        </select>
        <select className="education-directory-filter" aria-label="Filter by region" value={regionFilter} onChange={event=>{setRegionFilter(event.target.value);setTownFilter('all')}}>
          <option value="all">All regions</option>{availableRegions.map(value=><option key={value} value={value}>{value}</option>)}
        </select>
        <select className="education-directory-filter" aria-label="Filter by town or locality" value={townFilter} onChange={event=>setTownFilter(event.target.value)} disabled={availableTowns.length===0}>
          <option value="all">All towns / localities</option>{availableTowns.map(value=><option key={value} value={value}>{value}</option>)}
        </select>
        <select className="education-directory-filter" aria-label="Filter by ownership" value={ownershipFilter} onChange={event=>setOwnershipFilter(event.target.value)}>
          <option value="all">All ownership</option><option value="non_private">Non-private / public</option><option value="private">Private</option>
        </select>
        <select className="education-directory-filter" aria-label="Group institutions by" value={groupBy} onChange={event=>setGroupBy(event.target.value as 'region'|'type')}>
          <option value="region">Group by region</option><option value="type">Group by institution type</option>
        </select>
      </>}
      <button type="submit" className="education-directory-search-button" disabled={busy}><Search size={14}/> Search</button>
      {query&&<button type="button" className="education-directory-clear-button" onClick={()=>{setSearchInput('');setQuery('')}}>Clear</button>}
    </form>
    {view==='institutions'&&candidateReviewCounts.total>0&&<section className="education-directory-review-toolbar">
      <div className="education-directory-review-heading">
        <strong>EMIS national register review</strong>
        <span>{candidateReviewCounts.included} include · {candidateReviewCounts.excluded} exclude · {candidateReviewCounts.undecided} undecided</span>
        <small>Use the type, region, town and ownership filters above to review undecided rows as a group. Group actions never overwrite a prior decision; use the individual row controls to deliberately change one. All decisions require a reason and do not publish any school by themselves.</small>
      </div>
      <div className="education-directory-review-counts">
        <span>{filteredCandidateRows.length.toLocaleString()} undecided candidates in the current filtered group</span>
        <span>{candidateReviewCounts.primary}/670 primary accepted · {candidateReviewCounts.high}/323 high accepted</span>
        <span>Candidate CSV composition: {candidateReviewCounts.primarySource} primary · {candidateReviewCounts.highSource} high · {candidateReviewCounts.collegeSource} college · {candidateReviewCounts.unclassified} unclassified</span>
        {candidateReviewCounts.sourceMismatchTotal>0&&<span>{candidateReviewCounts.sourceMismatchTotal} source mismatch flagged · {candidateReviewCounts.sourceMismatchUndecided} still unresolved and excluded from group actions</span>}
      </div>
      <div className="education-directory-source-reconciliation">
        <div className="education-directory-source-reconciliation-heading">
          <strong>Comparing the Ministry’s 2023 and 2024 summaries with its detailed named-school tables</strong>
          <p>The Ministry PDF publishes separate regional summary totals for 2023 and 2024, but one detailed named-school list without a year column on individual entries. The totals below therefore show the published two-year context separately from the names; they cannot identify which individual entries account for each annual change.</p>
        </div>
        <div className="education-directory-source-reconciliation-table-wrap">
          <table>
            <thead><tr><th scope="col">Region</th><th scope="col">Summary 2023 P / H</th><th scope="col">Summary 2024 P / H</th><th scope="col">PDF-listed non-private P / H</th><th scope="col">PDF-listed private P / H</th><th scope="col">College / unclassified / CSV mismatch</th></tr></thead>
            <tbody>
              {candidateRegionReconciliation.map(row=><tr key={row.region}>
                <th scope="row">{row.region}</th>
                <td>{row.publicPrimary2023+row.privatePrimary2023} / {row.publicHigh2023+row.privateHigh2023}</td>
                <td>{row.publicPrimary+row.privatePrimary} / {row.publicHigh+row.privateHigh}</td>
                <td>{row.nonPrivatePrimarySource} / {row.nonPrivateHighSource}</td>
                <td>{row.privatePrimarySource} / {row.privateHighSource}</td>
                <td>{row.college} / {row.unclassified} / {row.sourceMismatch}</td>
              </tr>)}
              <tr className="education-directory-source-reconciliation-total">
                <th scope="row">National total</th>
                <td>669 / 323</td>
                <td>670 / 323</td>
                <td>607 / 291</td>
                <td>67 / 37</td>
                <td>{candidateReviewCounts.collegeSource} / {candidateReviewCounts.unclassified} / {candidateReviewCounts.sourceMismatchTotal}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <small>The detailed list contains 674 primary and 328 high-school candidates after setting aside the CSV-only code 9005 row. Against the 2024 summary (670 primary / 323 high), that is 4 more primary and 5 more high entries. Against the 2023 summary (669 / 323), it is 5 more primary and 5 more high entries. The source does not provide year labels per named row or identify individual exclusions. One college and two unclassified rows remain separate. No school is excluded automatically. <a href={EMIS_URL} target="_blank" rel="noreferrer">Open the Ministry source PDF</a>.</small>
      </div>
      <input value={batchReviewNote} onChange={event=>setBatchReviewNote(event.target.value)} maxLength={240} placeholder="Reason for each individual or group decision (required)" aria-label="Reason for EMIS review decision"/>
      <div className="education-directory-review-actions">
        <button type="button" className="secondary" disabled={batchReviewBusy||candidateReviewCounts.total!==1006} onClick={downloadEmisCandidateReviewSheet}><Download size={14}/> Download 1,006-row review sheet</button>
        <button type="button" disabled={batchReviewBusy||filteredCandidateRows.length===0||batchReviewNote.trim().length<5} onClick={()=>void applyCandidateBatchDecision(true)}>Include undecided filtered group</button>
        <button type="button" className="secondary" disabled={batchReviewBusy||filteredCandidateRows.length===0||batchReviewNote.trim().length<5} onClick={()=>void applyCandidateBatchDecision(false)}>Exclude undecided filtered group</button>
        <button type="button" className="complete" disabled={batchReviewBusy||!canFinalizeEmisRegister} onClick={()=>void finalizeEmisRegister()}>Finalise exact 993 register</button>
      </div>
      {!canFinalizeEmisRegister&&<small className="education-directory-review-hint">Finalisation unlocks only after all 1,006 source rows have yes/no decisions and the accepted set is exactly 670 primary plus 323 high schools, with 13 excluded rows preserved.</small>}
    </section>}

    {notice&&<p className="education-directory-notice" role="status">{notice}</p>}
    {emisReconciliationCsv&&<div className="education-directory-notice" role="status"><span>PDF reconciliation file ready. It contains every parsed school row, including entries whose level could not be determined. Confirm every row against the Ministry source, mark every row <b>yes</b> or <b>no</b> in <code>include_in_993_register</code>, and set each accepted entry to <code>primary_school</code> or <code>secondary_school</code>. The accepted set must contain exactly 670 primary and 323 high schools; exactly 13 rows remain no. Then use Import CSV.</span><button type="button" className="education-directory-import-button" onClick={()=>{const blob=new Blob([emisReconciliationCsv],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download="study-space-emis-reconciliation-2023-2024.csv";link.click();URL.revokeObjectURL(url)}}><Download size={15}/> Download reconciliation CSV</button></div>}
    {view==='institutions'?<>
      <div className="education-directory-import"><div><strong>Complete the national school directory</strong><p>The official Ministry/EMIS 2023/2024 register contains <b>993 school names</b>: 323 high/secondary schools and 670 primary schools, including public, mission and private schools. The accepted-register view currently contains <b>{schoolCoverage.length.toLocaleString()} non-candidate school entries</b>, plus <b>{emisCandidateInstitutions.length.toLocaleString()} EMIS source candidates awaiting review</b>. Review candidates do not count towards the 993 accepted records or the primary/high-school progress totals until individually confirmed. Accepted entries currently include <b>{highSchoolCount} of 323 high-school places</b> and <b>{primarySchoolCount} of 670 primary-school places</b>. <b>{remainingHighSchoolNames} high-school places</b> and {remainingPrimarySchoolNames} primary-school places remain to be reconciled against the official list. {officialSchoolInstitutions.length===EXPECTED_EMIS_SCHOOL_COUNT?'The full official EMIS register has been imported and reconciled.':'The official EMIS register has not yet been fully imported; the counts above are current directory entries, not a claim that they have all been matched or re-verified.'} Use the secure import to add/refresh the complete register in one operation. All 993 accepted-register rows must pass the source count check before anything is marked verified. The separate 1,006-row source candidate import remains in needs_review and is excluded from the accepted-register counters until confirmed. Missing source fields remain blank. After import, school names and education levels are verified against the official register; the list does not independently confirm that each school is currently operating. The 2025 EMIS 16th-Day Survey reports 986 primary and secondary schools with a 97.2% reporting rate, but provides aggregate totals rather than a replacement named-school register. The 2023/2024 PDF's summary totals 993 schools, while its detailed regional name tables do not reconcile to that summary; the importer reports every regional mismatch and blocks the upsert rather than dropping entries silently.</p><a href={EMIS_URL} target="_blank" rel="noreferrer">Official Ministry/EMIS 2023/2024 named-school register <ExternalLinkIcon/></a> <a href={EMIS_2025_SURVEY_URL} target="_blank" rel="noreferrer">2025 EMIS aggregate survey <ExternalLinkIcon/></a></div><button type="button" className="education-directory-import-button education-directory-import-primary" disabled={busy||remainingSchoolNames===0} onClick={()=>void importOfficialEmisPdf()}><Download size={16}/> {busy?'Import in progress…':remainingSchoolNames===0?'Official school register loaded':'Import from official source (all 993 schools)'}</button><label className="education-directory-import-button"><FileUp size={16}/> Upload PDF<input type="file" accept="application/pdf,.pdf" disabled={busy} onChange={event=>{void importEmisPdf(event.target.files?.[0]);event.currentTarget.value=''}}/></label><label className="education-directory-import-button"><FileUp size={16}/> Import reconciliation CSV<input type="file" accept=".csv,text/csv" disabled={busy} onChange={event=>{void importCsv(event.target.files?.[0]);event.currentTarget.value=''}}/></label><small className="education-directory-import-source-note">The detailed Ministry tables contain 1,006 source candidates, while the summary states 993. Use the reconciliation CSV to import all 1,006 as <b>needs review</b> candidates; they stay hidden from student suggestions. Leave <b>include_in_993_register</b> blank until the Ministry confirms the individual 2024 entries. The 993-row verified import remains blocked until every school is reconciled.</small></div>
      <div className="education-directory-add"><h3>Add institution manually</h3><div className="education-directory-form"><input value={institutionName} onChange={e=>setInstitutionName(e.target.value)} placeholder="Institution / school name"/><select value={institutionType} onChange={e=>setInstitutionType(e.target.value)}><option value="primary_school">Primary school</option><option value="secondary_school">High school</option><option value="combined_school">Combined school</option><option value="university">University</option><option value="college">College</option><option value="tvet">TVET / vocational</option><option value="adult_learning">Adult learning</option><option value="other">Other</option></select><input value={region} onChange={e=>setRegion(e.target.value)} placeholder="Region"/><input value={town} onChange={e=>setTown(e.target.value)} placeholder="Town / locality"/><input value={postalAddress} onChange={e=>setPostalAddress(e.target.value)} placeholder="Postal address (optional)"/><input value={telephone} onChange={e=>setTelephone(e.target.value)} placeholder="Telephone (optional)"/><input value={mobilePhone} onChange={e=>setMobilePhone(e.target.value)} placeholder="Mobile / cell (optional)"/><button className="primary-button" disabled={busy||!institutionName.trim()} onClick={()=>void addInstitution()}>Add institution</button></div></div>
      {loading?<div className="education-directory-empty">Loading institutions…</div>:filteredInstitutions.length===0?<div className="education-directory-empty">No institutions match these filters. Change the type, region or town to broaden the list.</div>:<div className="education-directory-groups">
        <div className="education-directory-results-summary"><strong>{filteredInstitutions.length.toLocaleString()} institutions</strong><span>{groupBy==='region'?'Grouped by region':'Grouped by institution type'}</span></div>
        {groupedInstitutions.map(group=><section className="education-directory-group" key={group.label}>
          <header><h3>{group.label}</h3><span>{group.items.length.toLocaleString()} {group.items.length===1?'institution':'institutions'}</span></header>
          <div className="education-directory-list">{group.items.map(item=>{
            const isEmisCandidate=item.metadata?.dataset==='emis_school_directory_candidates'&&item.verification_status==='needs_review'
            const decision=item.metadata?.include_in_993_register
            return <article className="education-directory-row" key={item.id}>
              <div className="education-directory-row-details">
                <strong>{item.name}</strong>
                <small>{[item.institution_type.replace(/_/g,' '),item.region,item.town,item.registration_status].filter(Boolean).join(' · ')}</small>
                <small>{[item.postal_address,item.telephone?'Tel: '+item.telephone:null,item.mobile_phone?'Mobile: '+item.mobile_phone:null].filter(Boolean).join(' · ')}</small>
                {isEmisCandidate&&<small className="education-directory-candidate-source">EMIS code: {String(item.metadata?.school_code||'Not supplied')} · Source row: {String(item.metadata?.source_row_id||'')}</small>}
                {isEmisCandidate&&item.metadata?.source_reconciliation_status==='not_found_in_ministry_pdf'&&<small className="education-directory-source-mismatch"><strong>Source mismatch — not in the Ministry PDF.</strong> {String(item.metadata?.source_reconciliation_reason||'Verify this candidate against another authoritative register before inclusion.')}</small>}
                {isEmisCandidate&&item.metadata?.historical_emis_source_status==='listed_in_2011_ministry_paycode_register'&&<small className="education-directory-historical-source">Historical Ministry record: listed in the 2011 pay-code register as code 9005. <a href={String(item.metadata?.historical_emis_source_url||'https://www.gov.sz/images/stories/edupolicies/schools%20lists%20by%20pay%20code%202011.pdf#page=41')} target="_blank" rel="noreferrer">Open 2011 register</a>. This does not confirm inclusion in the 2023/2024 list or current operation.</small>}
                {item.source_url&&<a href={item.source_url} target="_blank" rel="noreferrer">{item.source_title||'Source reference'}</a>}
              </div>
              <div className="education-directory-row-controls">
                {isEmisCandidate&&<div className="education-directory-row-review">
                  <span className={'education-directory-review-state '+(decision===true?'is-included':decision===false?'is-excluded':'is-undecided')}>{decision===true?'Decision: include':decision===false?'Decision: exclude':'Undecided'}</span>
                  <div className="education-directory-row-review-actions">
                    <button type="button" disabled={batchReviewBusy||batchReviewNote.trim().length<5||item.metadata?.source_reconciliation_status==='not_found_in_ministry_pdf'} title={item.metadata?.source_reconciliation_status==='not_found_in_ministry_pdf'?'Cannot include until confirmed in another authoritative register.':undefined} onClick={()=>void applyCandidateBatchDecision(true,[item])} aria-label={'Include '+item.name}>Include</button>
                    <button type="button" className="secondary" disabled={batchReviewBusy||batchReviewNote.trim().length<5} onClick={()=>void applyCandidateBatchDecision(false,[item])} aria-label={'Exclude '+item.name}>Exclude</button>
                  </div>
                </div>}
                <select aria-label={'Verification status for '+item.name} disabled={busy||item.metadata?.dataset==='emis_school_directory_candidates'} title={item.metadata?.dataset==='emis_school_directory_candidates'?'Source candidates remain in review until included in the reconciled 993-row register.':undefined} value={item.verification_status} onChange={e=>void updateInstitutionStatus(item,e.target.value)}>
                  <option value="pending_verification">Pending verification</option><option value="verified">Verified</option><option value="needs_review">Needs review</option><option value="inactive">Inactive</option>
                </select>
              </div>
            </article>
          })}</div>
        </section>)}
      </div>}
    </>:<>
      <div className="education-directory-add"><h3>Add subject or programme</h3><div className="education-directory-form"><input value={offeringName} onChange={e=>setOfferingName(e.target.value)} placeholder="Subject / course / programme"/><input value={offeringCurriculum} onChange={e=>setOfferingCurriculum(e.target.value)} placeholder="Curriculum or qualification"/><select value={offeringLevel} onChange={e=>setOfferingLevel(e.target.value)}><option>Primary</option><option>Secondary High</option><option>High School</option><option>Matric</option><option>Tertiary</option></select><input value={offeringGrade} onChange={e=>setOfferingGrade(e.target.value)} placeholder="Grade / form (optional)"/><input value={offeringCode} onChange={e=>setOfferingCode(e.target.value)} placeholder="Subject / module code"/><input value={offeringAuthority} onChange={e=>setOfferingAuthority(e.target.value)} placeholder="Authority / exam board"/><input value={offeringUrl} onChange={e=>setOfferingUrl(e.target.value)} placeholder="Official source URL"/><button className="primary-button" disabled={busy||!offeringName.trim()||!offeringCurriculum.trim()||!offeringUrl.trim()} onClick={()=>void addOffering()}>Add offering</button></div></div>
      {loading?<div className="education-directory-empty">Loading curriculum…</div>:<div className="education-directory-list">{filteredOfferings.map(item=><article className="education-directory-row" key={item.id}><div><strong>{item.subject_name}</strong><small>{[item.curriculum_name,item.qualification_level,item.grade_or_form,item.module_code,item.authority_name].filter(Boolean).join(' · ')}</small><a href={item.source_url} target="_blank" rel="noreferrer">{item.source_type} · Open source</a></div><select aria-label={'Verification status for '+item.subject_name} disabled={busy} value={item.verification_status} onChange={e=>void updateOfferingStatus(item,e.target.value)}><option value="pending_verification">Pending verification</option><option value="verified">Verified</option><option value="needs_review">Needs review</option><option value="retired">Retired</option></select></article>)}</div>}
    </>}
    <footer className="education-directory-footnote"><ShieldCheck size={15}/><span>The official EMIS 2023/2024 register is the school-name baseline. School names and levels are verified against the register when the official import succeeds; verification status is shown on each record, and the register does not certify that a school is still operating. Tertiary institutions and programme entries are sourced from ESHEC. Only verified directory names appear in student suggestions.</span><a href={ESHEC_URL} target="_blank" rel="noreferrer">ESHEC 2026 register <ExternalLinkIcon/></a></footer>
  </section>
}

function ExternalLinkIcon(){return <span aria-hidden="true">↗</span>}
