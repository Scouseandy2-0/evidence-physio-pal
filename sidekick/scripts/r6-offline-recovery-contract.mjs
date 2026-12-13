// Pure recovery contract. Does not open files, prompt, authenticate, send
// requests or grant ownership. Outputs are review decisions, never authority.
import {createHash} from 'node:crypto';
const hex32=/^[a-f0-9]{32}$/,hash=/^[a-f0-9]{64}$/,run=/^psk-r6-[a-f0-9]{32}$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const worker=/^physiosidekick-r6-qa-([a-f0-9]{16})$/;
const sha=x=>createHash('sha256').update(x).digest('hex');
const object=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const keys=(x,k)=>object(x)&&Object.keys(x).sort().join(',')===[...k].sort().join(',');
const match=(r,x)=>typeof x==='string'&&r.test(x);
const utc=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x)
 &&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const stateKeys=['account','runId','workerName','databaseName','releaseHash','sourceGraphHash','approvalHash','openedAt','normalUntil','cleanupUntil'];
export const dependencyClasses=Object.freeze(['workers','versions','active-routes-and-settings','legacy-environments',
 'worker-previews-and-builds','pages-and-retained-deployments','dispatch','other-d1-clients']);

export function reviewR6Recovery({scope,events,readback,dependencies,now}){
 const hold=reason=>({decision:'hold',reason,hostedAcceptance:false});
 if(!keys(scope,stateKeys)||!match(hex32,scope.account)||!match(run,scope.runId)||!match(worker,scope.workerName)
 ||scope.databaseName!=='physiosidekick-r6-db-'+scope.workerName.slice(-16)
 ||![scope.releaseHash,scope.sourceGraphHash,scope.approvalHash].every(x=>match(hash,x))
 ||![now,scope.openedAt,scope.normalUntil,scope.cleanupUntil].every(Number.isSafeInteger)
 ||now<scope.openedAt||scope.openedAt>=scope.normalUntil||scope.normalUntil>=scope.cleanupUntil
 ||scope.normalUntil-scope.openedAt>3600000||scope.cleanupUntil-scope.normalUntil>3600000)
  return hold('SCOPE_INVALID');
 if(now>=scope.cleanupUntil)return hold('FRESH_CLEANUP_APPROVAL_REQUIRED');
 if(!Array.isArray(events)||events.length<1||events.length>9)return hold('JOURNAL_INVALID');
 const owning={};let pending=null,closed=false,previous='0'.repeat(64),lastTime=scope.openedAt;
 for(const [i,row] of events.entries()){
  if(!keys(row,['seq','previous','time','operation','stage','identity','digest'])||row.seq!==i
   ||row.previous!==previous||!Number.isSafeInteger(row.time)||row.time<lastTime||row.time>now||closed)
   return hold('JOURNAL_INVALID');
  const {digest,...bare}=row;
  let resource,verb;
  if(i===0){
   if(row.operation!=='bind_scope'||row.stage!=='ack'||row.identity!==sha(JSON.stringify(scope))||row.time!==scope.openedAt)
    return hold('JOURNAL_SCOPE_MISMATCH');
  }else{
   const m=typeof row.operation==='string'&&/^(create|delete)_(worker|database)$/.exec(row.operation);
   if(!m||!['intent','ack'].includes(row.stage))return hold('OPERATION_NOT_PERMITTED');
   [,verb,resource]=m;
   if(verb==='create'&&row.time>=scope.normalUntil)return hold('OPERATION_EXPIRED');
   if(row.stage==='intent'){
    if(pending||row.identity!==null||verb==='create'&&(owning[resource]||resource==='worker'&&owning.database||resource==='database'&&owning.worker?.deleted)||
     verb==='delete'&&(!owning[resource]||owning[resource].deleted||resource==='database'&&owning.worker&&!owning.worker.deleted))
      return hold('JOURNAL_TRANSITION_INVALID');
   }else{
    if(pending!==row.operation)return hold('JOURNAL_TRANSITION_INVALID');
    const x=row.identity;
    if(verb==='create'){
     const ok=resource==='worker'?keys(x,['id','name','tag'])&&match(hex32,x.id)&&x.name===scope.workerName&&x.tag===scope.runId:
      keys(x,['id','name','createdAt'])&&match(uuid,x.id)&&x.name===scope.databaseName&&utc(x.createdAt)
      &&Date.parse(x.createdAt)>=scope.openedAt&&Date.parse(x.createdAt)<=row.time;
     if(!ok)return hold('CREATE_ACK_INVALID');
    }else if(x!==owning[resource].identity.id)return hold('DELETE_ACK_INVALID');
   }
  }
  if(!match(hash,digest)||sha(JSON.stringify(bare))!==digest)return hold('JOURNAL_INTEGRITY_MISMATCH');
  if(i>0&&row.stage==='intent')pending=row.operation;
  if(i>0&&row.stage==='ack'){
   pending=null;
   if(verb==='create')owning[resource]={identity:row.identity,deleted:false};
   else {owning[resource].deleted=true;closed=Object.values(owning).every(x=>x.deleted);}
  }
  previous=digest;lastTime=row.time;
 }
 if(pending?.startsWith('create_'))return hold('LOST_CREATE_ACK_NO_ADOPT_OR_RECREATE');
 if(pending?.startsWith('delete_'))return {decision:'readback_only',reason:'LOST_DELETE_ACK_NO_REPEAT',hostedAcceptance:false};
 if(!keys(readback,['account','worker','database','observedAt','freshApprovalHash'])
 ||readback.account!==scope.account||readback.freshApprovalHash!==scope.approvalHash
 ||!Number.isSafeInteger(readback.observedAt)||readback.observedAt<lastTime||now-readback.observedAt>30000||readback.observedAt>now)
  return hold('FRESH_READBACK_AND_APPROVAL_REQUIRED');
 for(const resource of ['worker','database']){
  const x=owning[resource],r=readback[resource];
  if(!x||x.deleted){if(r!==null)return hold('UNEXPECTED_RESOURCE');continue;}
  if(!keys(r,Object.keys(x.identity))||!Object.entries(x.identity).every(([k,v])=>r[k]===v))return hold('OWNERSHIP_MISMATCH');
 }
 if(!owning.worker&&!owning.database||closed)return {decision:'no_owned_resources_after_readback',hostedAcceptance:false};
 if(owning.worker&&!owning.worker.deleted)return {decision:'review_worker_route_closure_first',hostedAcceptance:false};
 if(!keys(dependencies,['account','databaseId','observedAt','classes'])||dependencies.account!==scope.account
 ||dependencies.databaseId!==owning.database.identity.id||dependencies.observedAt<lastTime||dependencies.observedAt>readback.observedAt
 ||!Number.isSafeInteger(dependencies.observedAt)||!keys(dependencies.classes,dependencyClasses)
 ||!Object.values(dependencies.classes).every(x=>keys(x,['status','evidenceHash'])
   &&['complete_clear','verified_inapplicable'].includes(x.status)&&match(hash,x.evidenceHash)))
  return hold('DEPENDENCY_PROOF_INCOMPLETE');
 return {decision:'review_exact_database_cleanup',hostedAcceptance:false};
}

// IDs and bytes must come from a closed allowlist and a separately pinned
// manifest. This pure helper cannot attest to path safety or provenance.
export function verifyR6SourceGraph(entries,expected,approvedManifestHash){
 if(!object(entries)||!object(expected)||!match(hash,approvedManifestHash))return false;
 const names=Object.keys(expected).sort();
 if(!names.length||names.length>256||!keys(entries,names))return false;
 const graph=[];
 for(const p of names){
  const bytes=entries[p];
  if(p.length>180||!/^sidekick\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+$/.test(p)
   ||p.split('/').some(x=>x==='.'||x==='..')||!(bytes instanceof Uint8Array)||bytes.length>25*1024*1024
   ||!match(hash,expected[p])||sha(bytes)!==expected[p])return false;
  graph.push([p,expected[p]]);
 }
 return sha(JSON.stringify(graph))===approvedManifestHash;
}
