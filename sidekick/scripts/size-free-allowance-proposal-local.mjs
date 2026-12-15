// Fictional validated records, never changes entitlements or resolves identifiers.
import {readFile,writeFile} from 'node:fs/promises';
import {validateWorkspace,emptyWorkspace} from '../web/workspace-data.js';import {workspaceCapacity} from '../web/workspace-capacity.js';
const f=JSON.parse(await readFile('qa/fixtures/educational-corrections-2026-12-15.json')).fixtures;
const policies={current:{saved:10,appraisals:3,reflections:3,teachingPlans:1,studySets:1,cards:10},proposedNotApproved:{saved:20,appraisals:5,reflections:10,teachingPlans:1,studySets:2,cards:10}};
const rows=[];
for(const [policy,p] of Object.entries(policies))for(const scenario of ['5000-ASCII-abstracts','max-fields-ASCII-stress']){
 const large=scenario.startsWith('max'),w=emptyWorkspace();
 w.saved=Array.from({length:p.saved},(_,i)=>({...f.papers.medA,id:'MED:'+String(999990100+i),pmid:String(999990100+i),abstract:'x'.repeat(large?80000:5000),notes:large?'n'.repeat(20000):''}));
 w.appraisals=Array.from({length:p.appraisals},(_,i)=>({...f.appraisals.medA,id:'a-'+i,paperId:w.saved[i].id,pmid:w.saved[i].pmid,findings:'Own fictional findings. '+(large?'f'.repeat(4900):'')}));
 w.reflections=Array.from({length:p.reflections},(_,i)=>({...f.linkedReflection,id:'r-'+i,appraisalId:w.appraisals[i%p.appraisals].id,paperId:w.appraisals[i%p.appraisals].paperId,learning:'Own fictional reflection. '+(large?'r'.repeat(9900):'')}));
 w.teachingPlans=[{...f.base.teachingPlans[0],sources:[f.sourceSnapshots.medA]}];
 w.studySets=Array.from({length:p.studySets},(_,i)=>({...f.base.studySets[0],id:'s-'+i,cards:Array.from({length:p.cards},(_,j)=>({...f.base.studySets[0].cards[0],id:'c-'+j,answer:large?'a'.repeat(6000):'Own fictional answer.'}))}));
 rows.push({policy,scenario,...workspaceCapacity(validateWorkspace(w))});
}
await writeFile('qa/evidence/free-allowance-capacity-2026-12-15.json',JSON.stringify({kind:'fictional-local-sizing-not-policy-approval',date:'2026-12-15',policies,rows,limitations:'Not typical usage, traffic, conversion, retention, willingness to pay, physical D1 allocation or Free CPU proof. The stress case maximizes selected fields only. Count allowances cannot promise byte capacity. No pricing/allowance changes.',additionalSpendGBP:0},null,2)+'\n');
console.log(JSON.stringify(rows));
