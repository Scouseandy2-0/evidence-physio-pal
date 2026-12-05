import {signedOwner,sameOrigin,memberJSON} from './membership.js';
const supportEmail='support@physiosidekick.com';
export const privacyKinds={access:'Access my personal data',correction:'Correct my personal data',erasure:'Request erasure / close my app workspace',restriction:'Restrict use of my personal data',objection:'Object to use of my personal data',portability:'Request a portable copy'};
export function privacyDueDate(timestamp){const date=new Date(timestamp),day=date.getUTCDate();date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+1);const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();date.setUTCDate(Math.min(day,last));return date.toISOString().slice(0,10);}
// Do not roll the retention cutoff into March when the earlier year lacks 29 February.
export function privacyRetentionCutoff(timestamp){
 const cutoff=new Date(timestamp),day=cutoff.getUTCDate();
 cutoff.setUTCDate(1);cutoff.setUTCFullYear(cutoff.getUTCFullYear()-3);
 const lastDay=new Date(Date.UTC(cutoff.getUTCFullYear(),cutoff.getUTCMonth()+1,0)).getUTCDate();
 cutoff.setUTCDate(Math.min(day,lastDay));
 return cutoff.getTime();
}
const exactFields=(body,fields)=>Object.keys(body).length===fields.length&&fields.every(field=>Object.hasOwn(body,field));
async function readBody(request){if(!request.headers.get('content-type')?.startsWith('application/json'))throw Error('Expected JSON.');const reader=request.body?.getReader();if(!reader)throw Error('Missing request.');const chunks=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();throw Error('Request is too large.');}chunks.push(value);}const bytes=new Uint8Array(size);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length;}return JSON.parse(new TextDecoder().decode(bytes));}
function requestList(row){return JSON.parse(row?.items||'[]').map(r=>({...r,respondBy:privacyDueDate(r.receivedAt)}));}
export async function privacyAPI(request,env){
 const path=new URL(request.url).pathname,admin=path==='/api/privacy-admin';
 if(!['/api/privacy-requests','/api/privacy-admin'].includes(path))return memberJSON({error:'Not found'},404);
 const owner=signedOwner(request),email=request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
 if(!owner||!email)return memberJSON({error:'Sign in to submit a verified privacy request. You can also email support without signing in.'},401);
 if(admin&&!(env.ACCOUNT_MODE==='multi'
 ? owner===env.PREVIEW_OWNER_ID
 : (env.PLUS_OWNER_EMAILS||'').split(',').map(s=>s.trim().toLowerCase()).includes(email)))return memberJSON({error:'Not found'},404);
 if(!['GET','POST'].includes(request.method))return memberJSON({error:'Use GET or POST'},405);
 if(request.method==='POST'&&!sameOrigin(request))return memberJSON({error:'Request origin does not match.'},403);
 if(!env.DB)return memberJSON({error:admin?'Privacy register storage is unavailable. Refresh before retrying.':`Privacy requests are unavailable here. Email ${supportEmail} instead.`},503);
 try{
  if(request.method==='GET'){
   const row=admin?await env.DB.prepare("SELECT json_group_array(json_object('id',id,'owner',owner_id,'email',contact_email,'kind',kind,'status',status,'receivedAt',received_at,'updatedAt',updated_at)) AS items FROM (SELECT * FROM privacy_requests WHERE status != 'closed' ORDER BY received_at LIMIT 50)").bind().first():await env.DB.prepare("SELECT json_group_array(json_object('id',id,'kind',kind,'status',status,'receivedAt',received_at,'updatedAt',updated_at)) AS items FROM (SELECT * FROM privacy_requests WHERE owner_id = ? ORDER BY received_at DESC LIMIT 20)").bind(owner).first();
   return memberJSON({requests:requestList(row),...(admin?{totalOpen:(await env.DB.prepare("SELECT count(*) AS count FROM privacy_requests WHERE status != 'closed'").bind().first()).count}:{})});
  }
  let body;try{body=await readBody(request);}catch{return memberJSON({error:'Use a valid JSON request no larger than 2 KB.'},400);}
  if(!body||typeof body!=='object'||Array.isArray(body))return memberJSON({error:'Use a valid request object.'},400);
  const now=Date.now();
  if(admin){
   if(body.action==='purge_expired'){
    if(!exactFields(body,['action']))return memberJSON({error:'Use only the expired register purge action.'},400);
    // One statement establishes both scope and the actual number removed.
    const result=await env.DB.prepare("DELETE FROM privacy_requests WHERE status = 'closed' AND closed_at IS NOT NULL AND closed_at < ?").bind(privacyRetentionCutoff(now)).run();
    const removed=result?.meta?.changes;
    if(result?.success!==true||!Number.isSafeInteger(removed)||removed<0)throw Error('Purge not confirmed.');
    return memberJSON({removed});
   }
   if(!exactFields(body,['id','status'])||!['reviewing','closed'].includes(body.status)||typeof body.id!=='string'||!/^privacy_[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(body.id))return memberJSON({error:'Choose a valid request and status.'},400);
   const row=await env.DB.prepare("UPDATE privacy_requests SET status = ?, updated_at = ?, closed_at = ?, open_key = CASE WHEN ? = 'closed' THEN NULL ELSE open_key END WHERE id = ? AND status != 'closed' RETURNING id").bind(body.status,now,body.status==='closed'?now:null,body.status,body.id).first();
   return row?memberJSON({updated:true}):memberJSON({error:'The request is no longer open. Refresh the inbox.'},409);
  }
  if(!Object.hasOwn(privacyKinds,body.kind)||Object.keys(body).some(k=>k!=='kind'))return memberJSON({error:'Choose a supported request type. Do not include notes or identity documents.'},400);
  if(email.length>254||!/^\S+@\S+\.\S+$/.test(email))return memberJSON({error:'Your sign-in email could not be verified. Email support instead.'},400);
  const id='privacy_'+crypto.randomUUID(),key=owner+':'+body.kind;
  const inserted=await env.DB.prepare('INSERT INTO privacy_requests (id, owner_id, contact_email, kind, status, received_at, updated_at, open_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(open_key) DO NOTHING RETURNING id').bind(id,owner,email,body.kind,'received',now,now,key).first();
  const row=await env.DB.prepare('SELECT id, kind, status, received_at AS receivedAt FROM privacy_requests WHERE open_key = ? AND owner_id = ?').bind(key,owner).first();
  if(!row)throw Error();return memberJSON({request:{...row,respondBy:privacyDueDate(row.receivedAt)},alreadyOpen:!inserted},inserted?201:200);
 }catch{
  if(admin)return memberJSON({error:'The register operation could not be confirmed. Refresh before retrying. No automatic email was sent.'},503);
  return memberJSON({error:`Your request could not be confirmed. Keep any existing reference and email ${supportEmail}; no automatic email has been sent.`},503);
 }
}
