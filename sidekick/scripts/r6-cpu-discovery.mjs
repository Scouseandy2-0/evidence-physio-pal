// Exact finite discovery/projection preparation; no log reader or native HTTP.
import {requireProof as need,closed,digest,canonical} from './r6-operational-io.mjs';
import {RETAINED} from './r6-retained-anchors.mjs';
import {verifyR6CPURayProjection} from './r6-cpu-projection.mjs';
export const CPU_INTROSPECTION='/analytics/sql/introspection?account_tag='+RETAINED.account+'&dataset_name=logs.workersLogs&include_columns=true&include_attributes=true&include_wae=false';
const mapping={scriptName:['scriptName','$workers.scriptName','String'],versionId:['versionId','$workers.scriptVersion.id','String'],cpuTimeMs:['cpuTimeMs','$workers.cpuTimeMs','Float64'],outcome:['outcome','$workers.outcome','String'],requestId:['requestId','$metadata.requestId','String'],rayId:['rayId','$metadata.rayId','String']};
export function cpuFields(metadata){
 need(metadata&&Array.isArray(metadata.datasets)&&metadata.datasets.length===1,'CPU_DATASET_UNAVAILABLE_OR_UNDESCRIBABLE');const d=metadata.datasets[0];need(d.name==='logs.workersLogs'&&d.kind?.logs?.sampling==='unsampled'&&Array.isArray(d.columns),'CPU_DATASET_NOT_UNSAMPLED');
 const fields={};for(const [alias,[column,key,type]]of Object.entries(mapping)){
  const top=d.columns.filter(c=>c.name===column),attr=(d.attributes??[]).filter(c=>c.name===key);need(top.length+attr.length>0,'CPU_FIELD_NOT_YET_PRESENT');need(top.length+attr.length===1,'CPU_FIELD_AMBIGUOUS');const f=top[0]??attr[0];need(f.data_type===type||alias==='cpuTimeMs'&&['UInt32','UInt64','Int64'].includes(f.data_type),'CPU_FIELD_TYPE_HOLD');fields[alias]=top.length?column:"attributes['"+key+"']";
 }
 // Never infer redaction from a field's absence. Missing keys may be silently
 // truncated in introspection. Only a boolean result may leave the owner process.
 const redaction=(d.attributes??[]).filter(c=>c.name==='$workers.event.request.headers.x-sidekick-qa-token');need(redaction.length===1&&redaction[0].data_type==='String','HEADER_REDACTION_PROBE_UNAVAILABLE');
 return {fields,redactionExpression:"attributes['$workers.event.request.headers.x-sidekick-qa-token']",metadataHash:digest(canonical({fields}))};
}
export function cpuQuery(projection,{versions,start,end,responses,redactionOnly=false}){
 closed(versions,['candidate','rollback']);need(Object.values(versions).every(x=>/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x))&&versions.candidate!==versions.rollback&&[start,end].every(Number.isSafeInteger)&&end>start&&end-start<=3600000,'CPU_QUERY_SCOPE_HOLD');
 // Re-derive the finite expression set, not arbitrary introspected SQL text.
 for(const [alias,[column,key]]of Object.entries(mapping))need([column,"attributes['"+key+"']"].includes(projection.fields[alias]),'CPU_QUERY_EXPRESSION_HOLD');
 const select=redactionOnly?"("+projection.redactionExpression+" = 'REDACTED') AS redacted":Object.entries(projection.fields).map(([alias,expr])=>expr+' AS '+alias).join(', ');
 if(redactionOnly)need(projection.redactionExpression==="attributes['$workers.event.request.headers.x-sidekick-qa-token']",'CPU_QUERY_EXPRESSION_HOLD');
 need(Array.isArray(responses)&&responses.length>0&&responses.length<=300&&new Set(responses.map(x=>x.rayId)).size===responses.length&&responses.every(x=>/^[a-f0-9]{16}(?:-[A-Z]{3})?$/.test(x.rayId)&&Object.values(versions).includes(x.versionId)),'CPU_QUERY_CORRELATION_HOLD');
 const params={worker:RETAINED.worker,candidate:versions.candidate,rollback:versions.rollback};responses.forEach((x,i)=>params['ray_'+i]=x.rayId);
 return {query:'SELECT '+select+' FROM logs.workersLogs WHERE '+projection.fields.scriptName+' = $worker AND '+projection.fields.versionId+' IN ($candidate,$rollback) AND '+projection.fields.rayId+' IN ('+responses.map((_,i)=>'$ray_'+i).join(',')+') AND '+projection.fields.cpuTimeMs+' IS NOT NULL LIMIT 301',params,scope:{accountTag:RETAINED.account},time_range:{start:new Date(start).toISOString(),end:new Date(end).toISOString()}};
}
export function cpuData(response,context){
 need(response&&Array.isArray(response.data)&&response.rows===response.data.length&&response.data.length<=300,'CPU_RESPONSE_SCHEMA_HOLD');return verifyR6CPURayProjection(response.data,{worker:RETAINED.worker,...context});
}
export function verifyRedaction(response){need(response&&Array.isArray(response.data)&&response.rows===2&&response.data.length===2&&response.data.every(x=>x&&Object.keys(x).join(',')==='redacted'&&x.redacted===true),'CPU_CANARY_REDACTION_UNPROVEN');return {twoInvocationCanariesRedacted:true,rawHeadersRetrieved:false};}
export async function observeCPUFields(read,{guard,pause=ms=>new Promise(r=>setTimeout(r,ms))}){
 for(let i=0;i<3;i++){guard();const metadata=await read();try{return cpuFields(metadata);}catch(e){if(!['CPU_FIELD_NOT_YET_PRESENT','HEADER_REDACTION_PROBE_UNAVAILABLE'].includes(e.safeCode)||i===2)throw e;}await pause(10000);guard();}
}
export async function observeCPURows(read,context,{guard,redactionOnly=false,pause=ms=>new Promise(r=>setTimeout(r,ms))}){
 const expected=context.responses.length,wanted=new Map(context.responses.map(r=>[r.rayId,r.versionId]));
 for(let i=0;i<3;i++){
  guard();const out=await read();need(out&&Array.isArray(out.data)&&out.rows===out.data.length&&out.data.length<=expected,'CPU_RESPONSE_SCHEMA_HOLD');
  const seen=new Set();for(const r of out.data){if(redactionOnly){need(r&&Object.keys(r).join(',')==='redacted'&&r.redacted===true,'CPU_CANARY_REDACTION_UNPROVEN');continue;}
   closed(r,['scriptName','versionId','cpuTimeMs','outcome','requestId','rayId']);need(r.scriptName===RETAINED.worker&&wanted.get(r.rayId)===r.versionId&&!seen.has(r.rayId)&&r.outcome==='ok'&&Number.isFinite(r.cpuTimeMs)&&r.cpuTimeMs>=0&&r.cpuTimeMs<10,'CPU_OBSERVATION_MISMATCH');seen.add(r.rayId);
  }
  if(out.data.length===expected)return out;
  need(i<2,'CPU_OBSERVATIONS_NOT_READY');await pause(10000);guard();
 }
}
