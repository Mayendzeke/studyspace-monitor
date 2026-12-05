import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const sodiumModule = await import("https://esm.sh/libsodium-wrappers@0.7.15");
const sodium = (sodiumModule.default ?? sodiumModule) as any;

const PROJECT_REF = "tibcoottzstnqkfpwabk";
const GITHUB_OWNER = "Mayendzeke";
const GITHUB_REPO = "studyspace-monitor";
const ALLOWED_ORIGIN = Deno.env.get("APP_ORIGIN") ?? "https://mayendzeke.github.io";
const headers = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
  "Vary": "Origin",
};
const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers });

function namedKey(variable: string): string {
  const raw = Deno.env.get(variable) ?? "";
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed?.default === "string" ? parsed.default : raw;
  } catch { return raw; }
}
function publishableKey() { return namedKey("SUPABASE_PUBLISHABLE_KEYS") || Deno.env.get("SUPABASE_ANON_KEY") || ""; }
function serviceKey() { return namedKey("SUPABASE_SECRET_KEYS") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""; }

type Context = { userId: string; admin: any; isFounder: boolean };
async function authenticate(request: Request, requireFounder = false, requiredPermission = 'integrations.view'): Promise<Context> {
  const authorization = request.headers.get("Authorization") ?? "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? "";
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const anon = publishableKey();
  const service = serviceKey();
  if (!token) throw new Response(JSON.stringify({ error: "Sign in is required." }), { status: 401, headers });
  if (!url || !anon || !service) throw new Response(JSON.stringify({ error: "The secure integration service is not configured." }), { status: 503, headers });
  const caller = createClient(url, anon, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
  const { data: auth, error: authError } = await caller.auth.getUser(token);
  if (authError || !auth.user) throw new Response(JSON.stringify({ error: "Your Monitor session is not valid." }), { status: 401, headers });
  const { data: assurance, error: assuranceError } = await caller.auth.mfa.getAuthenticatorAssuranceLevel(token);
  if (assuranceError || assurance.currentLevel !== "aal2") throw new Response(JSON.stringify({ error: "Complete authenticator verification before using enterprise integrations." }), { status: 403, headers });
  const [{ data: founder, error: founderError }, { data: canView, error: viewError }, { data: canManage, error: manageError }] = await Promise.all([
    caller.rpc("main_is_founder"),
    caller.rpc("main_has_permission", { required_permission: requiredPermission }),
    caller.rpc("main_has_permission", { required_permission: "integrations.manage" }),
  ]);
  if (viewError || canView !== true) throw new Response(JSON.stringify({ error: "Integration workspace permission is required." }), { status: 403, headers });
  if (requireFounder && (founderError || founder !== true || manageError || canManage !== true)) {
    throw new Response(JSON.stringify({ error: "Only the active Founder can change provider credentials or production deployment state." }), { status: 403, headers });
  }
  return { userId: auth.user.id, admin: createClient(url, service, { auth: { persistSession: false } }), isFounder: founder === true };
}

async function readSecret(admin: any, name: string): Promise<string> {
  const { data, error } = await admin.rpc("monitor_get_integration_secret", { p_name: name });
  if (error) throw new Error("Encrypted integration credential could not be read.");
  return typeof data === "string" ? data : "";
}
async function saveSecret(admin: any, name: string, value: string, description: string) {
  const { error } = await admin.rpc("monitor_store_integration_secret", {
    p_name: name, p_secret: value, p_description: description,
  });
  if (error) throw new Error("Credential could not be stored in Supabase Vault.");
}
async function recordCheck(admin: any, userId: string, provider: string, type: string, status: string, latency: number | null, httpStatus: number | null, details: Record<string, unknown>) {
  const { error } = await admin.from("monitor_integration_checks").insert({
    provider_key: provider, check_type: type, status, latency_ms: latency,
    http_status: httpStatus, details, checked_by: userId,
  });
  if (error) console.error("[Monitor integrations] Check result could not be persisted.");
}
function parsePrometheus(raw: string) {
  const interesting = /(cpu|memory|disk|storage|connection|wal|query|cache|pool|transaction|replication|io)/i;
  const output: { name: string; labels: string; value: number }[] = [];
  for (const line of raw.split("\n")) {
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^([a-zA-Z_:][a-zA-Z0-9_:]*)(\{[^}]*\})?\s+([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?|NaN|[+-]?Inf)$/);
    if (!match || !interesting.test(match[1])) continue;
    const value = Number(match[3]);
    if (!Number.isFinite(value)) continue;
    output.push({ name: match[1], labels: (match[2] ?? "").slice(0, 300), value });
    if (output.length >= 80) break;
  }
  return output;
}
async function supabaseCheck(ctx: Context) {
  const token = await readSecret(ctx.admin, "studyspace_monitor_supabase_management_token");
  if (!token) {
    for (const [provider, type] of [["supabase_management","metrics"],["supabase_management","logs"],["supabase_backups","backup_inventory"]] as const)
      await recordCheck(ctx.admin,ctx.userId,provider,type,"not_configured",null,null,{reason:"Management API credential has not been configured."});
    return { configured:false, status:"not_configured", message:"Add a scoped Supabase Management API token to enable provider logs, platform metrics and backup inventory." };
  }
  const authHeaders = { Authorization: "Bearer " + token, Accept: "application/json" };
  const base = "https://api.supabase.com/v1/projects/" + PROJECT_REF;
  const end = new Date();
  const start = new Date(end.getTime() - 60 * 60 * 1000);
  const metricsStart = Date.now();
  const [metricsResponse, logsResponse, backupsResponse] = await Promise.all([
    fetch(base + "/analytics/endpoints/metrics", { headers: authHeaders, signal: AbortSignal.timeout(20000) }),
    fetch(base + "/analytics/endpoints/logs?" + new URLSearchParams({
      sql:"SELECT source, count() AS event_count, max(timestamp) AS latest_event, countIf(toInt32OrZero(log_attributes['response.status_code']) >= 400) AS error_count FROM logs WHERE timestamp >= now() - INTERVAL 1 HOUR GROUP BY source ORDER BY event_count DESC LIMIT 20",
      iso_timestamp_start:start.toISOString(), iso_timestamp_end:end.toISOString(),
    }), { headers: authHeaders, signal: AbortSignal.timeout(20000) }),
    fetch(base + "/database/backups", { headers: authHeaders, signal: AbortSignal.timeout(20000) }),
  ]);
  const elapsed = Date.now() - metricsStart;
  const metricsRaw = metricsResponse.ok ? await metricsResponse.text() : "";
  const metrics = parsePrometheus(metricsRaw);
  let logs: unknown[] = [];
  if (logsResponse.ok) {
    const payload = await logsResponse.json();
    logs = Array.isArray(payload?.result) ? payload.result : Array.isArray(payload) ? payload : [];
  }
  let backups: any = null;
  if (backupsResponse.ok) backups = await backupsResponse.json();
  const metricsStatus = metricsResponse.ok && metrics.length ? "connected" : metricsResponse.status === 403 ? "permission_missing" : metricsResponse.ok ? "degraded" : "error";
  const logsStatus = logsResponse.ok ? "connected" : logsResponse.status === 403 ? "permission_missing" : "error";
  const backupStatus = backupsResponse.ok ? "connected" : backupsResponse.status === 403 ? "permission_missing" : "error";
  await recordCheck(ctx.admin,ctx.userId,"supabase_management","metrics",metricsStatus,elapsed,metricsResponse.status,{metric_count:metrics.length,metrics:metrics.slice(0,80)});
  await recordCheck(ctx.admin,ctx.userId,"supabase_management","logs",logsStatus,null,logsResponse.status,{sources:logs});
  const backupRows = Array.isArray(backups?.backups) ? backups.backups : [];
  const completedBackups = backupRows.filter((row:any)=>row.status==="COMPLETED");
  const sortedBackups = [...backupRows].sort((a:any,b:any)=>Date.parse(b.inserted_at)-Date.parse(a.inserted_at));
  const latestBackup = completedBackups.sort((a:any,b:any)=>Date.parse(b.inserted_at)-Date.parse(a.inserted_at))[0] ?? null;
  const backupSummary = {
    region: typeof backups?.region==="string"?backups.region:null,
    walg_enabled: backups?.walg_enabled===true,
    pitr_enabled: backups?.pitr_enabled===true,
    backup_count: backupRows.length,
    completed_count: completedBackups.length,
    latest_completed_at: latestBackup?.inserted_at ?? null,
    latest_status: sortedBackups[0]?.status ?? null,
    physical_backup_data: backups?.physical_backup_data ?? null,
  };
  await recordCheck(ctx.admin,ctx.userId,"supabase_backups","backup_inventory",backupStatus,null,backupsResponse.status,backupSummary);
  const overall = metricsStatus==="connected" && logsStatus==="connected" ? "connected" : "degraded";
  return {
    configured:true,status:overall,
    metrics:{status:metricsStatus,httpStatus:metricsResponse.status,count:metrics.length,values:metrics},
    logs:{status:logsStatus,httpStatus:logsResponse.status,sources:logs},
    backups:{status:backupStatus,httpStatus:backupsResponse.status,...backupSummary},
    checkedAt:new Date().toISOString(),
  };
}
async function platformMetricsCheck(ctx: Context) {
  const token=await readSecret(ctx.admin,"studyspace_monitor_supabase_management_token");
  if(!token){
    await recordCheck(ctx.admin,ctx.userId,"supabase_management","metrics","not_configured",null,null,{reason:"Supabase Management API token is not configured."});
    return {status:"not_configured",values:[],message:"Connect a Supabase Management API token with analytics_logs_read permission in Integrations to retrieve provider metrics."};
  }
  const started=Date.now();
  const response=await fetch("https://api.supabase.com/v1/projects/"+PROJECT_REF+"/analytics/endpoints/metrics",{
    headers:{Authorization:"Bearer "+token,Accept:"text/plain"},signal:AbortSignal.timeout(20000),
  });
  if(!response.ok){
    const status=response.status===403?"permission_missing":"error";
    await recordCheck(ctx.admin,ctx.userId,"supabase_management","metrics",status,Date.now()-started,response.status,{});
    return {status,values:[],httpStatus:response.status,message:status==="permission_missing"?"The token needs analytics_logs_read permission.":"The Supabase metrics endpoint did not return a successful response."};
  }
  const raw=await response.text();
  const values=parsePrometheus(raw);
  const status=values.length?"connected":"degraded";
  await recordCheck(ctx.admin,ctx.userId,"supabase_management","metrics",status,Date.now()-started,response.status,{metric_count:values.length,metrics:values});
  return {status,values,httpStatus:response.status,checkedAt:new Date().toISOString()};
}
async function platformLogsCheck(ctx: Context) {
  const token=await readSecret(ctx.admin,"studyspace_monitor_supabase_management_token");
  if(!token){
    await recordCheck(ctx.admin,ctx.userId,"supabase_management","logs","not_configured",null,null,{reason:"Supabase Management API token is not configured."});
    return {status:"not_configured",sources:[],message:"Connect a scoped Supabase Management API token in Integrations to read real platform logs."};
  }
  const end=new Date();
  const start=new Date(end.getTime()-60*60*1000);
  const sql="SELECT source, count() AS event_count, max(timestamp) AS latest_event, countIf(toInt32OrZero(log_attributes['response.status_code']) >= 400 OR upper(log_attributes['parsed.error_severity']) IN ('ERROR','FATAL','PANIC') OR lower(log_attributes['level']) IN ('error','fatal')) AS error_count FROM logs WHERE timestamp >= now() - INTERVAL 1 HOUR GROUP BY source ORDER BY event_count DESC LIMIT 20";
  const started=Date.now();
  const response=await fetch("https://api.supabase.com/v1/projects/"+PROJECT_REF+"/analytics/endpoints/logs?"+new URLSearchParams({
    sql,iso_timestamp_start:start.toISOString(),iso_timestamp_end:end.toISOString(),
  }),{headers:{Authorization:"Bearer "+token,Accept:"application/json"},signal:AbortSignal.timeout(20000)});
  if(!response.ok){
    const status=response.status===403?"permission_missing":"error";
    await recordCheck(ctx.admin,ctx.userId,"supabase_management","logs",status,Date.now()-started,response.status,{});
    return {status,sources:[],httpStatus:response.status,message:status==="permission_missing"?"The token needs analytics_logs_read permission.":"The Supabase logs API did not return a successful response."};
  }
  const payload=await response.json();
  const sources=Array.isArray(payload?.result)?payload.result:Array.isArray(payload)?payload:[];
  await recordCheck(ctx.admin,ctx.userId,"supabase_management","logs","connected",Date.now()-started,response.status,{sources});
  return {status:"connected",sources,httpStatus:response.status,checkedAt:new Date().toISOString()};
}
async function githubCheck(ctx: Context) {
  const token = await readSecret(ctx.admin, "studyspace_monitor_github_actions_token");
  const requestHeaders: Record<string,string> = { Accept:"application/vnd.github+json", "X-GitHub-Api-Version":"2022-11-28" };
  if(token) requestHeaders.Authorization="Bearer "+token;
  const started=Date.now();
  const response=await fetch("https://api.github.com/repos/"+GITHUB_OWNER+"/"+GITHUB_REPO+"/actions/runs?per_page=8",{
    headers:requestHeaders,signal:AbortSignal.timeout(20000),
  });
  let payload:any={};
  if(response.ok)payload=await response.json();
  const runs=Array.isArray(payload.workflow_runs)?payload.workflow_runs:[];
  const status=response.ok?(token?"connected":"degraded"):response.status===403?"permission_missing":"error";
  await recordCheck(ctx.admin,ctx.userId,"github_actions","connectivity",status,Date.now()-started,response.status,{
    authenticated:!!token,read_access:response.ok,write_access_verified:false,run_count:runs.length,
  });
  return {
    configured:!!token,status,readAccess:response.ok,writeAccessVerified:false,
    message:!token?"Public workflow status is readable. Add a fine-grained GitHub token with Actions write permission to enable dispatch and rollback.":response.ok?"GitHub repository access verified. Actions write permission is verified when a deployment is dispatched.":"GitHub repository API access failed.",
    runs:runs.map((run:any)=>({
      id:run.id,name:run.name,display_title:run.display_title,status:run.status,
      conclusion:run.conclusion,html_url:run.html_url,run_started_at:run.run_started_at,
      head_branch:run.head_branch,head_sha:run.head_sha,
    })),
    checkedAt:new Date().toISOString(),
  };
}
async function verifyFounderMfa(ctx: Context, request: Request) {
  const token=request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim()??"";
  const caller=createClient(Deno.env.get("SUPABASE_URL")??"",publishableKey(),{
    global:{headers:{Authorization:request.headers.get("Authorization")??""}},auth:{persistSession:false},
  });
  const {data,error}=await caller.auth.mfa.getAuthenticatorAssuranceLevel(token);
  if(error||data.currentLevel!=="aal2"||!ctx.isFounder)throw new Response(JSON.stringify({error:"Founder authenticator verification is required."}),{status:403,headers});
}
async function saveGitHubRepositorySecret(token:string,name:string,value:string) {
  await sodium.ready;
  const api="https://api.github.com/repos/"+GITHUB_OWNER+"/"+GITHUB_REPO;
  const authHeaders={Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"};
  const keyResponse=await fetch(api+"/actions/secrets/public-key",{headers:authHeaders,signal:AbortSignal.timeout(15000)});
  if(!keyResponse.ok)throw new Error("GitHub Secrets API is unavailable. Grant repository Secrets: write permission.");
  const keyPayload=await keyResponse.json();
  if(typeof keyPayload.key!=="string"||typeof keyPayload.key_id!=="string")throw new Error("GitHub did not return its repository encryption key.");
  const publicKey=sodium.from_base64(keyPayload.key,sodium.base64_variants.ORIGINAL);
  const encrypted=sodium.crypto_box_seal(sodium.from_string(value),publicKey);
  const encryptedValue=sodium.to_base64(encrypted,sodium.base64_variants.ORIGINAL);
  const response=await fetch(api+"/actions/secrets/"+encodeURIComponent(name),{
    method:"PUT",headers:{...authHeaders,"Content-Type":"application/json"},
    body:JSON.stringify({encrypted_value:encryptedValue,key_id:keyPayload.key_id}),
    signal:AbortSignal.timeout(15000),
  });
  if(!response.ok)throw new Error("GitHub rejected the encrypted "+name+" repository secret. Confirm Secrets: write permission.");
}
async function recoveryCheck(ctx: Context) {
  const githubToken=await readSecret(ctx.admin,"studyspace_monitor_github_actions_token");
  const githubHeaders:Record<string,string>={Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"};
  if(githubToken)githubHeaders.Authorization="Bearer "+githubToken;
  const githubResponse=await fetch("https://api.github.com/repos/"+GITHUB_OWNER+"/"+GITHUB_REPO+"/actions/workflows/backup.yml/runs?per_page=10",{
    headers:githubHeaders,signal:AbortSignal.timeout(20000),
  });
  let githubPayload:any={};
  if(githubResponse.ok)githubPayload=await githubResponse.json();
  const runs=(githubPayload.workflow_runs??[]).map((run:any)=>({
    id:run.id,name:run.name,display_title:run.display_title,status:run.status,
    conclusion:run.conclusion,html_url:run.html_url,run_started_at:run.run_started_at,
    head_branch:run.head_branch,head_sha:run.head_sha,event:run.event,run_number:run.run_number,
  }));
  const releaseResponse=await fetch("https://api.github.com/repos/"+GITHUB_OWNER+"/"+GITHUB_REPO+"/releases?per_page=100",{headers:githubHeaders,signal:AbortSignal.timeout(15000)});
  let backupReleases:any[]=[];
  if(releaseResponse.ok){
    const releasePayload=await releaseResponse.json();
    backupReleases=(Array.isArray(releasePayload)?releasePayload:[]).filter((release:any)=>String(release.tag_name??"").startsWith("studyspace-backup-")).map((release:any)=>({
      tag_name:release.tag_name,name:release.name,created_at:release.created_at,html_url:release.html_url,
      assets:(release.assets??[]).map((asset:any)=>({name:asset.name,size:asset.size,browser_download_url:asset.browser_download_url})),
    }));
  }
  let backupSecretNames:string[]=[];
  let backupSecretsConfigured:boolean|null=null;
  if(githubToken){
    const secretList=await fetch("https://api.github.com/repos/"+GITHUB_OWNER+"/"+GITHUB_REPO+"/actions/secrets?per_page=100",{headers:githubHeaders,signal:AbortSignal.timeout(15000)});
    if(secretList.ok){
      const secretPayload=await secretList.json();
      backupSecretNames=(secretPayload.secrets??[]).map((item:any)=>String(item.name));
      backupSecretsConfigured=["SUPABASE_DB_URL","SUPABASE_SERVICE_ROLE_KEY","BACKUP_AGE_RECIPIENT"].every(name=>backupSecretNames.includes(name));
    }
  }
  const latestRun=runs[0]??null;
  const latestRelease=backupReleases[0]??null;
  const runTime=latestRun?.run_started_at?Date.parse(latestRun.run_started_at):NaN;
  const releaseTime=latestRelease?.created_at?Date.parse(latestRelease.created_at):NaN;
  const releaseMatchesLatestRun=Number.isFinite(runTime)&&Number.isFinite(releaseTime)&&releaseTime>=runTime-10*60*1000&&releaseTime<=runTime+2*60*60*1000;
  const backupPublished=latestRun?.status==="completed"&&latestRun.conclusion==="success"&&releaseMatchesLatestRun;
  const githubStatus=githubResponse.ok?(backupPublished?"connected":"degraded"):githubResponse.status===403?"permission_missing":"error";
  await recordCheck(ctx.admin,ctx.userId,"github_actions","backup_inventory",githubStatus,null,githubResponse.status,{run_count:runs.length,latest_conclusion:latestRun?.conclusion??null,backup_secrets_configured:backupSecretsConfigured,release_count:backupReleases.length,latest_release_at:latestRelease?.created_at??null,latest_run_has_release:releaseMatchesLatestRun});

  const supabaseToken=await readSecret(ctx.admin,"studyspace_monitor_supabase_management_token");
  let backups:any=null;
  let backupStatus="not_configured";
  let backupHttpStatus:number|null=null;
  if(supabaseToken){
    const response=await fetch("https://api.supabase.com/v1/projects/"+PROJECT_REF+"/database/backups",{
      headers:{Authorization:"Bearer "+supabaseToken,Accept:"application/json"},signal:AbortSignal.timeout(20000),
    });
    backupHttpStatus=response.status;
    if(response.ok){
      const payload=await response.json();
      const rows=Array.isArray(payload?.backups)?payload.backups:[];
      const completed=rows.filter((item:any)=>item.status==="COMPLETED");
      const latest=[...rows].sort((a:any,b:any)=>Date.parse(b.inserted_at)-Date.parse(a.inserted_at))[0]??null;
      const latestCompleted=[...completed].sort((a:any,b:any)=>Date.parse(b.inserted_at)-Date.parse(a.inserted_at))[0]??null;
      backups={region:payload.region??null,walg_enabled:payload.walg_enabled===true,pitr_enabled:payload.pitr_enabled===true,backup_count:rows.length,completed_count:completed.length,latest_status:latest?.status??null,latest_completed_at:latestCompleted?.inserted_at??null,physical_backup_data:payload.physical_backup_data??null};
      backupStatus="connected";
    }else backupStatus=response.status===403?"permission_missing":"error";
  }
  await recordCheck(ctx.admin,ctx.userId,"supabase_backups","backup_inventory",backupStatus,null,backupHttpStatus,backups??{reason:"Supabase Management API credential has not been configured."});
  return {
    github:{status:githubStatus,httpStatus:githubResponse.status,authenticated:!!githubToken,backupSecretsConfigured,backupSecretNames,runs,backupReleases},
    supabase:{status:backupStatus,httpStatus:backupHttpStatus,configured:!!supabaseToken,...(backups??{})},
    checkedAt:new Date().toISOString(),
  };
}
async function dispatchWorkflow(ctx: Context, request: Request, action: string, targetSha?: string) {
  await verifyFounderMfa(ctx,request);
  const token=await readSecret(ctx.admin,"studyspace_monitor_github_actions_token");
  if(!token)throw new Response(JSON.stringify({error:"A GitHub Actions write token has not been configured."}),{status:409,headers});
  const api="https://api.github.com/repos/"+GITHUB_OWNER+"/"+GITHUB_REPO;
  const apiHeaders={Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"};
  let sha=targetSha?.trim()??"";
  let workflow="deploy.yml";
  let inputs:Record<string,string>={};
  if(action==="deploy_main"){
    const response=await fetch(api+"/commits/main",{headers:apiHeaders,signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Response(JSON.stringify({error:"The current main branch commit could not be verified."}),{status:502,headers});
    const commit=await response.json();sha=String(commit.sha??"");
    inputs={target_sha:sha};
  } else if(action==="rollback"){
    if(!/^[0-9a-f]{40}$/i.test(sha))throw new Response(JSON.stringify({error:"Select a valid successful deployment commit."}),{status:400,headers});
    const response=await fetch(api+"/actions/runs?per_page=100&branch=main&status=completed",{headers:apiHeaders,signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Response(JSON.stringify({error:"Successful deployment history could not be verified."}),{status:502,headers});
    const payload=await response.json();
    const eligible=(payload.workflow_runs??[]).some((run:any)=>run.head_sha===sha&&run.head_branch==="main"&&run.conclusion==="success");
    if(!eligible)throw new Response(JSON.stringify({error:"Rollback is restricted to a commit from a successful main-branch workflow run."}),{status:422,headers});
    inputs={target_sha:sha};
  } else if(action==="run_backup"){
    const secretList=await fetch(api+"/actions/secrets?per_page=100",{headers:apiHeaders,signal:AbortSignal.timeout(15000)});
    if(!secretList.ok)throw new Response(JSON.stringify({error:"GitHub backup secrets could not be verified. Grant Secrets: read permission and configure all three backup secrets."}),{status:403,headers});
    const secretPayload=await secretList.json();
    const names=(secretPayload.secrets??[]).map((item:any)=>String(item.name));
    const missing=["SUPABASE_DB_URL","SUPABASE_SERVICE_ROLE_KEY","BACKUP_AGE_RECIPIENT"].filter(name=>!names.includes(name));
    if(missing.length)throw new Response(JSON.stringify({error:"Backup workflow is blocked until these GitHub repository secrets are configured: "+missing.join(", ")+". Use the secure backup setup in Integrations."}),{status:409,headers});
    workflow="backup.yml";
  } else throw new Response(JSON.stringify({error:"Unsupported deployment action."}),{status:400,headers});
  const response=await fetch(api+"/actions/workflows/"+workflow+"/dispatches",{
    method:"POST",headers:{...apiHeaders,"Content-Type":"application/json"},
    body:JSON.stringify({ref:"main",...(Object.keys(inputs).length?{inputs}:{})}),signal:AbortSignal.timeout(20000),
  });
  if(!response.ok){
    const status=response.status===403?403:502;
    await recordCheck(ctx.admin,ctx.userId,"github_actions","workflow_dispatch","error",null,response.status,{action,target_sha:sha||null,workflow});
    throw new Response(JSON.stringify({error:response.status===403?"GitHub denied workflow dispatch. Confirm the token has Actions: write permission.":"GitHub could not queue the requested workflow."}),{status,headers});
  }
  await recordCheck(ctx.admin,ctx.userId,"github_actions","workflow_dispatch","connected",null,response.status,{action,target_sha:sha||null,workflow});
  return {success:true,action,targetSha:sha||null,message:action==="rollback"?"Rollback deployment queued. Verify the resulting workflow before treating production as rolled back.":action==="run_backup"?"Encrypted database and Storage backup workflow queued. Check its run result before treating the backup as complete.":"Deployment of the verified main-branch commit queued."};
}

Deno.serve(async request=>{
  if(request.method==="OPTIONS")return new Response("ok",{headers});
  if(request.method!=="POST")return json(405,{error:"Method not allowed."});
  if(request.headers.get("Origin")!==ALLOWED_ORIGIN)return json(403,{error:"This application origin is not allowed."});
  try{
    const body=await request.json().catch(()=>null);
    if(!body||typeof body!=="object")return json(400,{error:"Invalid request body."});
    const action=String(body.action??"status");
    const ctx=await authenticate(request,["save_supabase_token","save_github_token","configure_backup","deploy_main","rollback","run_backup"].includes(action),action==="check_github"?"deployments.view":action==="check_recovery"?"recovery.view":action==="check_platform_logs"?"telemetry.view":action==="check_infrastructure"?"infrastructure.view":"integrations.view");
    if(action==="status"){
      const [supabaseToken,githubToken,checks]=await Promise.all([
        readSecret(ctx.admin,"studyspace_monitor_supabase_management_token"),
        readSecret(ctx.admin,"studyspace_monitor_github_actions_token"),
        ctx.admin.from("monitor_integration_checks").select("provider_key,check_type,status,checked_at,latency_ms,http_status,details").order("checked_at",{ascending:false}).limit(20),
      ]);
      if(checks.error)throw new Error("Integration check history could not be read.");
      return json(200,{
        credentials:{supabaseManagement:!!supabaseToken,githubActions:!!githubToken},
        aiProviders:{geminiConfigured:!!Deno.env.get("GEMINI_API_KEY"),cloudflareConfigured:!!(Deno.env.get("CLOUDFLARE_ACCOUNT_ID")&&Deno.env.get("CLOUDFLARE_API_TOKEN"))},
        checks:checks.data??[],
      });
    }
    if(action==="save_supabase_token"||action==="save_github_token"){
      const value=String(body.token??"").trim();
      if(value.length<20||value.length>4096)return json(400,{error:"Enter a valid provider token."});
      const name=action==="save_supabase_token"?"studyspace_monitor_supabase_management_token":"studyspace_monitor_github_actions_token";
      if(action==="save_github_token"){
        const githubHeaders={Authorization:"Bearer "+value,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"};
        const verify=await fetch("https://api.github.com/user",{headers:githubHeaders,signal:AbortSignal.timeout(15000)});
        if(!verify.ok)return json(422,{error:"GitHub rejected this token. Check that it is active."});
        const repositoryAccess=await fetch("https://api.github.com/repos/"+GITHUB_OWNER+"/"+GITHUB_REPO+"/actions/runs?per_page=1",{headers:githubHeaders,signal:AbortSignal.timeout(15000)});
        if(!repositoryAccess.ok)return json(422,{error:"This GitHub token cannot read Study Space Monitor workflow history. Grant repository access and Actions: read."});
      }else{
        const verify=await fetch("https://api.supabase.com/v1/projects/"+PROJECT_REF+"/analytics/endpoints/metrics",{headers:{Authorization:"Bearer "+value,Accept:"text/plain"},signal:AbortSignal.timeout(15000)});
        if(!verify.ok)return json(422,{error:verify.status===403?"The Supabase token needs analytics_logs_read permission for this project.":"Supabase rejected this Management API token."});
      }
      await saveSecret(ctx.admin,name,value,action==="save_supabase_token"?"Study Space Monitor Supabase Management API credential":"Study Space Monitor GitHub Actions credential");
      return json(200,{success:true,message:"Credential encrypted and stored in Supabase Vault. The secret value is never returned to the browser."});
    }
    if(action==="check_supabase")return json(200,{supabase:await supabaseCheck(ctx)});
    if(action==="check_platform_logs")return json(200,{platformLogs:await platformLogsCheck(ctx)});
    if(action==="check_infrastructure")return json(200,{providerMetrics:await platformMetricsCheck(ctx)});
    if(action==="check_github")return json(200,{github:await githubCheck(ctx)});
    if(action==="check_recovery")return json(200,{recovery:await recoveryCheck(ctx)});
    if(action==="configure_backup"){
      const dbUrl=String(body.databaseUrl??"").trim();
      const storageKey=String(body.storageServiceKey??"").trim();
      const recipient=String(body.ageRecipient??"").trim();
      if(dbUrl.length>2048||storageKey.length<20||storageKey.length>4096||!/^age1[0-9a-z]{40,}$/i.test(recipient))
        return json(400,{error:"Enter a valid project database URL, Storage service key and age public recipient."});
      let parsed:URL;
      try{parsed=new URL(dbUrl)}catch{return json(400,{error:"The database connection string is not a valid URL."})}
      const username=decodeURIComponent(parsed.username);
      const directHost=parsed.hostname===`db.${PROJECT_REF}.supabase.co`;
      const sessionPooler=parsed.hostname.endsWith(".pooler.supabase.com")&&username.endsWith("."+PROJECT_REF);
      if(!["postgres:","postgresql:"].includes(parsed.protocol)||!parsed.username||!parsed.password||![5432,6543].includes(Number(parsed.port||5432))||(!directHost&&!sessionPooler))
        return json(400,{error:"Use this project's direct PostgreSQL host or Supabase pooler URI, with a password and supported database port."});
      const supabaseUrl=Deno.env.get("SUPABASE_URL")??"";
      const storageProbe=await fetch(supabaseUrl+"/storage/v1/bucket",{headers:{apikey:storageKey,Authorization:"Bearer "+storageKey},signal:AbortSignal.timeout(15000)});
      if(!storageProbe.ok)return json(422,{error:"Supabase rejected the Storage service key. Use the production service_role or secret API key for this project."});
      const githubToken=await readSecret(ctx.admin,"studyspace_monitor_github_actions_token");
      if(!githubToken)return json(409,{error:"Connect the GitHub Actions token first. It needs repository Actions: write and Secrets: write permissions."});
      await saveGitHubRepositorySecret(githubToken,"SUPABASE_DB_URL",dbUrl);
      await saveGitHubRepositorySecret(githubToken,"SUPABASE_SERVICE_ROLE_KEY",storageKey);
      await saveGitHubRepositorySecret(githubToken,"BACKUP_AGE_RECIPIENT",recipient);
      await recordCheck(ctx.admin,ctx.userId,"github_actions","backup_inventory","connected",null,200,{backup_secrets_configured:true,encrypted_repository_secrets:3});
      return json(200,{success:true,message:"Backup credentials were encrypted and stored as GitHub repository secrets. The age private identity remains offline; run the backup workflow and verify its result."});
    }
    if(action==="deploy_main"||action==="rollback"||action==="run_backup")return json(200,await dispatchWorkflow(ctx,request,action,typeof body.targetSha==="string"?body.targetSha:undefined));
    return json(400,{error:"Unsupported integration action."});
  }catch(error){
    if(error instanceof Response)return new Response(await error.text(),{status:error.status,headers});
    console.error("[Monitor integrations] Request failed:",error instanceof Error?error.message:"unknown");
    return json(500,{error:"The integration operation could not be completed. Check the provider connection and try again."});
  }
});
