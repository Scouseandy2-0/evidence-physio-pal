// Cleanup proposal only. Uses reviewed complete coverage; no deletion transport.
import {validateIsolatedScope,validateWorker,validateDatabase,coverageDigest,hash} from './r6-isolated-contract.mjs';
import {requireProof as need} from './r6-operational-io.mjs';import {RETAINED as R} from './r6-retained-anchors.mjs';
export function verifyRetainedPresence(coverage,{workerAbsent=false,databaseAbsent=false}={}){const workers=coverage.classes.modernWorkers.pages.flatMap(p=>p.rows),databases=coverage.classes.databases.pages.flatMap(p=>p.rows);need(workers.some(x=>x.id===R.workerId)!==workerAbsent&&databases.some(x=>x.id===R.databaseId)!==databaseAbsent,'RETAINED_INVENTORY_PRESENCE_MISMATCH');}
export function reviewRetainedCleanup({scope,worker,database,first,second,now,workerAbsent=false,databaseAbsent=false,deletionAcknowledgementUnknown=false}){
 validateIsolatedScope(scope);need(scope.schemaVersion===3&&now>=scope.start&&now<scope.cleanupUntil,'ORIGINAL_CLEANUP_WINDOW_REQUIRED');if(!databaseAbsent)validateDatabase(database,scope);
 if(!workerAbsent)validateWorker(worker,scope);
 need(first.observedAt>=scope.start&&second.observedAt>=first.observedAt&&second.observedAt<=now&&coverageDigest(first,scope)===coverageDigest(second,scope),'FRESH_STABLE_DEPENDENCY_COVERAGE_REQUIRED');
 verifyRetainedPresence(first,{workerAbsent,databaseAbsent});verifyRetainedPresence(second,{workerAbsent,databaseAbsent});
 if(databaseAbsent){coverageDigest(second,scope,{databaseAbsent:true,workerAbsent});return {state:'original-database-absence-projection-verified',physicalErasureClaimed:false,deleteAuthorised:false};}
 if(deletionAcknowledgementUnknown)return {state:'readback-only',repeatDeleteAuthorised:false,deleteAuthorised:false};
 let references=0;for(const p of Object.values(second.classes)){if(p.kind==='enumerated')for(const page of p.pages)for(const row of page.rows)references+=(row.bindings??[]).filter(b=>b.type==='d1'&&(b.database_id??b.id)===R.databaseId).length;}
 if(references)return {state:'bound-database-held',references,required:'Separately approved exact-version detach or owned Worker removal, followed by new complete dependency readback.',deleteAuthorised:false};
 coverageDigest(second,scope,{databaseAbsent:true,workerAbsent});return {state:'unbound-database-cleanup-proposal',databaseId:R.databaseId,createdAt:R.databaseCreatedAt,workerDeletionRequired:false,coverageHash:hash(second),deleteAuthorised:false,requiresFreshOwnerDecision:true};
}
