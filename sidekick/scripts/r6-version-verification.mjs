import {requireProof as need,digest} from './r6-operational-io.mjs';
import {bindingIds,hash,UUID} from './r6-isolated-contract.mjs';
export function verifyR6Version(v,expected,id){
 need(UUID.test(id)&&v?.id===id&&v.main_module===expected.main_module&&v.compatibility_date===expected.compatibility_date&&hash(v.compatibility_flags??[])===hash(expected.compatibility_flags??[])&&v.observability?.enabled===expected.observability.enabled&&Number.isFinite(v.startup_time_ms)&&v.startup_time_ms>=0&&v.startup_time_ms<=1000,'VERSION_READBACK_MISMATCH');
 need(hash(bindingIds(v.bindings))===hash(bindingIds(expected.bindings)),'VERSION_BINDING_MISMATCH');
 if(expected.observability.enabled&&expected.observability.logs)need(v.observability.head_sampling_rate===1&&v.observability.logs?.enabled===true&&v.observability.logs.invocation_logs===true&&v.observability.traces?.enabled===false,'INVOCATION_ONLY_OBSERVABILITY_REQUIRED');
 for(const kind of ['logs','traces'])if(v.observability?.[kind]?.destinations)need(Array.isArray(v.observability[kind].destinations)&&v.observability[kind].destinations.length===0,'UNAPPROVED_OBSERVABILITY_EXPORT');
 if(expected.assets)need(v.assets?.config?.run_worker_first===true,'VERSION_ASSET_CONFIGURATION_MISMATCH');
 const limiter=v.bindings.find(b=>b.type==='ratelimit');if(limiter)need(limiter.simple?.limit===5&&limiter.simple.period===60,'LIMITER_MISMATCH');
 need(Array.isArray(v.modules)&&v.modules.length===expected.modules.length&&new Set(v.modules.map(m=>m.name)).size===expected.modules.length,'VERSION_MODULES_MISSING');
 for(const m of expected.modules){const got=v.modules.find(x=>x.name===m.name);need(got?.content_type===m.content_type&&typeof got.content_base64==='string'&&Buffer.from(got.content_base64,'base64').toString('base64')===got.content_base64&&digest(Buffer.from(got.content_base64,'base64'))===digest(Buffer.from(m.content_base64,'base64')),'EXACT_MODULE_MISMATCH');}
 return {id,startupMs:v.startup_time_ms,modules:expected.modules.length,bindingMetadataVerified:true,secretValuesReadBack:false,assetBytesServedVerified:false};
}
