// Pure validator for a future provider-side field projection, not a log reader.
// Never accepts raw invocation logs containing headers, URLs, cookies or IPs.
// CPU is Cloudflare's per-invocation field, not local timing or p50/p99.
export function verifyR6CPUProjection(rows,{worker,versions,requests}){
 const reject=()=>{throw new Error('CPU_PROJECTION_INCOMPLETE_OR_UNSAFE');};
 if(!/^physiosidekick-r6-qa-[a-f0-9]{16}$/.test(worker)||!Array.isArray(rows)||!Array.isArray(requests)||!requests.length||rows.length!==requests.length||rows.length>400)reject();
 const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
 if(!versions||!uuid.test(versions.candidate)||!uuid.test(versions.rollback)||versions.candidate===versions.rollback)reject();
 const allowed=['requestId','scriptName','versionId','cpuTimeMs','outcome'],seen=new Set(),wanted=new Map();
 for(const r of requests){if(!r||Object.keys(r).sort().join(',')!=='requestId,versionId'||typeof r.requestId!=='string'||!/^[a-zA-Z0-9_-]{8,80}$/.test(r.requestId)||!Object.values(versions).includes(r.versionId)||wanted.has(r.requestId))reject();wanted.set(r.requestId,r.versionId);}
 const measured={candidate:[],rollback:[]};
 for(const r of rows){
  if(!r||Object.keys(r).length!==allowed.length||!Object.keys(r).every(k=>allowed.includes(k))||seen.has(r.requestId)||!wanted.has(r.requestId)||r.scriptName!==worker||wanted.get(r.requestId)!==r.versionId||r.outcome!=='ok'||!Number.isFinite(r.cpuTimeMs)||r.cpuTimeMs<0||r.cpuTimeMs>10)reject();
  seen.add(r.requestId);const role=r.versionId===versions.candidate?'candidate':'rollback';measured[role].push(r.cpuTimeMs);
 }
 if(!measured.candidate.length||!measured.rollback.length)reject();
 return {kind:'provider-individual-cpu-projection',invocations:rows.length,roles:Object.fromEntries(Object.entries(measured).map(([k,v])=>[k,{count:v.length,maxCPUms:Math.max(...v)}])),units:'Cloudflare cpuTimeMs; rounded down to whole ms, 0 means under 1 ms',rawLogsIncluded:false,hostedAcceptance:false};
}

// Join only byte-for-byte Ray values from a separately approved correlation
// contract. The pure validator cannot establish provider provenance. If the
// provider represents IDs differently, first independently prove and repin
// an exact normalization; never silently strip a suffix.
export function verifyR6CPURayProjection(rows,{worker,versions,responses}){
 const reject=()=>{throw new Error('CPU_RAY_CORRELATION_HOLD');};
 const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===k;
 const ray=/^[a-f0-9]{16}(?:-[A-Z]{3})?$/;
 if(!Array.isArray(rows)||!Array.isArray(responses)||rows.length!==responses.length||!rows.length||rows.length>300)reject();
 const byRay=new Map();
 for(const r of responses){
  if(!keys(r,'rayId,versionId')||typeof r.rayId!=='string'||!ray.test(r.rayId)||byRay.has(r.rayId))reject();
  byRay.set(r.rayId,r.versionId);
 }
 const requests=[],projected=[];
 for(const row of rows){
  if(!keys(row,'cpuTimeMs,outcome,rayId,requestId,scriptName,versionId')||!byRay.has(row.rayId)
   ||byRay.get(row.rayId)!==row.versionId||row.cpuTimeMs>=10)reject();
  const {rayId,...clean}=row;
  byRay.delete(rayId);projected.push(clean);requests.push({requestId:clean.requestId,versionId:clean.versionId});
 }
 if(byRay.size)reject();
 return {...verifyR6CPUProjection(projected,{worker,versions,requests}),sourceProvenanceVerified:false};
}
