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
