import { readFile, readdir, mkdir } from "node:fs/promises";
import path from "node:path";

const base=String(process.env.SUPABASE_URL??"").replace(/\/$/,"");
const key=String(process.env.SUPABASE_SERVICE_ROLE_KEY??"");
const backupDir=path.resolve(process.env.STORAGE_RESTORE_DIR??"storage-backup");
const productionRef="tibcoottzstnqkfpwabk";
if(process.env.CONFIRM_RECOVERY_RESTORE!=="YES")throw new Error("Set CONFIRM_RECOVERY_RESTORE=YES after confirming the recovery target.");
if(!/^https:\/\//.test(base)||key.length<20)throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
const target=new URL(base);
const targetUser=String(process.env.RECOVERY_DATABASE_USER??"");
if((target.hostname.startsWith(productionRef+".")||targetUser.includes(productionRef))&&process.env.ALLOW_PRODUCTION_RESTORE!=="YES"){
  throw new Error("Refusing to restore Storage into the production project without ALLOW_PRODUCTION_RESTORE=YES.");
}
const headers={apikey:key,Authorization:"Bearer "+key};
const manifest=JSON.parse(await readFile(path.join(backupDir,"storage-manifest.json"),"utf8"));
if(manifest.project_ref!==productionRef||!Array.isArray(manifest.buckets))throw new Error("Storage backup manifest does not match the Study Space production project.");
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function request(url,init={},attempt=1){
  const response=await fetch(url,{...init,headers:{...headers,...(init.headers??{})},signal:AbortSignal.timeout(120000)});
  if((response.status===429||response.status>=500)&&attempt<4){await sleep(1000*attempt);return request(url,init,attempt+1);}
  if(!response.ok)throw new Error("Storage restore API returned HTTP "+response.status+".");
  return response;
}
function safeFile(bucket,objectPath){
  const parts=[bucket,...objectPath.split("/")];
  if(parts.some(part=>!part||part==="."||part===".."||part.includes("\\")||part.includes("\0")))throw new Error("Backup manifest contains an unsafe object path.");
  const resolved=path.resolve(backupDir,...parts);
  if(!resolved.startsWith(backupDir+path.sep))throw new Error("Backup object path escaped the restore directory.");
  return resolved;
}
const current=await (await request(base+"/storage/v1/bucket")).json();
if(!Array.isArray(current))throw new Error("Target Storage bucket inventory was not an array.");
let createdBuckets=0,uploadedObjects=0;
for(const bucket of manifest.buckets){
  const existing=current.find(item=>item.name===bucket.name);
  if(!existing){
    await request(base+"/storage/v1/bucket",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
      name:bucket.name,public:bucket.public===true,
      ...(bucket.file_size_limit==null?{}:{file_size_limit:bucket.file_size_limit}),
      ...(Array.isArray(bucket.allowed_mime_types)?{allowed_mime_types:bucket.allowed_mime_types}:{})
    })});
    createdBuckets++;
  }else if((existing.public===true)!==(bucket.public===true)||String(existing.file_size_limit??"")!==String(bucket.file_size_limit??"")||JSON.stringify(existing.allowed_mime_types??null)!==JSON.stringify(bucket.allowed_mime_types??null)){
    throw new Error("Target bucket settings do not match the backup for bucket "+bucket.name+". Correct the target bucket before restoring.");
  }
  const files=bucket.objects??[];
  let cursor=0;
  const workers=Array.from({length:4},async()=>{
    while(cursor<files.length){
      const item=files[cursor++];
      const source=safeFile(bucket.name,item.path);
      const bytes=await readFile(source);
      if(item.bytes!=null&&bytes.byteLength!==item.bytes)throw new Error("Backup object size verification failed.");
      const encoded=item.path.split("/").map(encodeURIComponent).join("/");
      const contentType=item.content_type??item.metadata?.mimetype??"application/octet-stream";
      await request(base+"/storage/v1/object/"+encodeURIComponent(bucket.name)+"/"+encoded,{
        method:"POST",
        headers:{"Content-Type":contentType,"x-upsert":"true"},
        body:bytes,
      });
      uploadedObjects++;
    }
  });
  await Promise.all(workers);
}
console.log("Storage restore complete: "+createdBuckets+" bucket(s) created, "+uploadedObjects+" object(s) uploaded.");
