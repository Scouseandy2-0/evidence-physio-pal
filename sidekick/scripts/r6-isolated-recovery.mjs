// Integrated owner-local cleanup-only reopen. No native provider executor.
import {open,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {withR6PrivateJournal} from './r6-private-recovery-journal.mjs';
import {validateIsolatedScope,validateApproval,hash} from './r6-isolated-contract.mjs';
import {privateFile,parseBoundedJSON,closed,requireProof as need} from './r6-operational-io.mjs';
import {IsolatedR6Controller} from './r6-isolated-controller.mjs';
export async function withIsolatedRecovery({folder,mode,scope,approval,expectedPlanHash,transport,payloads,assetHandoff,httpFetcher,wall=Date.now,mono},callback){
 need(['create','reopen'].includes(mode)&&typeof callback==='function','RECOVERY_MODE_REQUIRED');
 const path=join(folder,'approved-plan-v2.json');
 if(mode==='create'){
  validateIsolatedScope(scope);validateApproval(approval,scope);const plan={schemaVersion:2,scope,approval};need(hash(plan)===expectedPlanHash,'PLAN_APPROVAL_HASH_MISMATCH');
  const h=await open(path,'wx',0o600);try{await h.writeFile(JSON.stringify(plan)+'\n');await h.sync();}finally{await h.close();}
  const d=await open(folder,'r');try{await d.sync();}finally{await d.close();}
 }else{
  need(scope===undefined&&approval===undefined,'NO_REOPEN_SCOPE_OVERRIDE');
  const plan=parseBoundedJSON(await privateFile(path,{maxBytes:16384}));closed(plan,['schemaVersion','scope','approval']);need(plan.schemaVersion===2&&hash(plan)===expectedPlanHash,'PLAN_APPROVAL_HASH_MISMATCH');scope=plan.scope;approval=plan.approval;
  validateIsolatedScope(scope);validateApproval(approval,scope);
 }
 return withR6PrivateJournal({folder,scope,now:wall,mode},async journal=>{
  const controller=new IsolatedR6Controller({scope,approval,journal,transport,payloads,wall,mono,cleanupOnly:mode==='reopen',assetHandoff,httpFetcher});
  try{return await callback(controller,journal);}finally{controller.dispose();}
 });
}
