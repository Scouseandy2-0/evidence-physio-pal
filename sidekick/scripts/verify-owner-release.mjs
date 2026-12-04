// Integrity/eligibility only; never publishes, sends, reads secrets or applies SQL.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export async function verifyOwnerRelease(read=readFile){
 const errors=[];
 const manifest=JSON.parse(await read('qa/deploy/owner-transition-manifest.json','utf8'));
 const hosted=JSON.parse(await read('docs/owner-transition-hosted-r2-2026-12-04.json','utf8'));
 const transport=JSON.parse(await read('qa/deploy/owner-transition-hosted-manifest.json','utf8'));
 const plan=JSON.parse(await read('qa/deploy/owner-migration-plan.json','utf8'));
 const rollback=JSON.parse(await read('qa/deploy/passkey-maintenance-manifest.json','utf8'));
 const installer=JSON.parse(await read('qa/deploy/owner-main-migration-manifest.json','utf8'));
 const rehearsal=JSON.parse(await read('qa/deploy/owner-migration-rehearsal-manifest.json','utf8'));
 const schemaReceipt=JSON.parse(await read('docs/owner-migration-hosted-2026-12-04.json','utf8'));
 if(schemaReceipt.passed!==true||schemaReceipt.checks!==10||!schemaReceipt.namespaceClean||schemaReceipt.artifactSha256!==rehearsal.sha256)errors.push('SCHEMA_REHEARSAL_INCOMPLETE');
 for(const entry of [...manifest.artifacts,transport,rollback,installer,rehearsal]){
  const bytes=await read('qa/deploy/'+entry.file);
  if(sha(bytes)!==entry.sha256||Buffer.byteLength(bytes)!==entry.bytes)errors.push('ARTIFACT_DRIFT:'+entry.file);
 }
 if(sha(await read('qa/deploy/preview-guard-candidate.mjs'))!==manifest.guardBaseSha256)errors.push('GUARD_DRIFT');
 if(JSON.stringify(plan.steps.map(s=>s.file))!==JSON.stringify(['0010_passkey_candidate.sql','0011_passkey_recovery_resume.sql']))errors.push('MIGRATION_ALLOWLIST');
 for(const step of plan.steps){const source=await read('drizzle/'+step.file,'utf8');const statements=[...source.replace(/--[^\n]*/g,'').matchAll(/\s*(CREATE TRIGGER[\s\S]*?END;|[^;]+;)/g)].map(m=>m[1].trim());if(sha(source)!==step.sha256||JSON.stringify(statements)!==JSON.stringify(step.statements))errors.push('MIGRATION_DRIFT:'+step.file);}
 if(hosted.artifactSha256!==transport.sha256||hosted.revision!==transport.revision||hosted.serverStagesPassed!==20||hosted.sampledStages!==20||!hosted.functionalPassed||!hosted.sampledCpuHeadroomAccepted||Object.keys(hosted.cpuMsByStage).length!==20||Object.values(hosted.cpuMsByStage).some(n=>typeof n!=='number'||n<0||n>5))errors.push('HOSTED_EVIDENCE_INCOMPLETE');
 if(manifest.artifacts.find(x=>x.file==='owner-transition-main.mjs')?.origin!=='https://physiosidekick-preview.theconfidentphysio.workers.dev')errors.push('MAIN_REALM');
 return {integrityPassed:errors.length===0,errors,mainDeploymentAllowed:false,scope:'Read-only integrity check; default source deployment remains refused. Separately approved immutable overlay status is recorded in deployment receipts.',reason:'Optional owner setup is complete; see owner-optional-setup-complete-2026-12-04.json. Passkey-only activation remains off and default source promotion stays blocked.'};
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){const result=await verifyOwnerRelease();console.log(JSON.stringify(result));if(!result.integrityPassed)process.exitCode=1;}
