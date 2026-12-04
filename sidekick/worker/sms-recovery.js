// Optional recovery/setup candidate. No public route, app import or live sender.
// Credentials/configuration alone CANNOT enable this release.
export const SMS_LIMITS=Object.freeze({perDay:10,perMonth:50,perRecipientDay:2,cooldownMs:60000});
export const SMS_CAPABILITIES=Object.freeze({liveSending:false,ordinaryLogin:false,marketing:false});
const denied=reason=>({accepted:false,delivered:false,reason});
export async function sendRecoverySms(){return denied('SMS_DISABLED_PENDING_APPROVED_ACTIVATION');}
const requireThat=(condition,reason)=>{if(!condition)throw Error(reason);};
export function validateSmsRequest(request,recipient,now){
 requireThat(Number.isSafeInteger(now)&&Number.isSafeInteger(request?.requestedAt)&&request.requestedAt<=now,'INVALID_REQUEST');
 requireThat(['assisted-setup','recovery'].includes(request.purpose),'PURPOSE_NOT_ALLOWED');
 requireThat(typeof request.accountId==='string'&&request.accountId===recipient?.accountId,'RECIPIENT_MISMATCH');
 requireThat(typeof request.jobId==='string'&&/^[a-zA-Z0-9-]{16,80}$/.test(request.jobId),'INVALID_JOB');
 requireThat(/^\+447[1-57-9]\d{8}$/.test(recipient.phone||''),'UK_MOBILE_ONLY');
 requireThat(recipient.verified===true&&typeof recipient.verificationRef==='string'&&recipient.verificationRef.length>0&&Number.isSafeInteger(recipient.verifiedAt)&&recipient.verifiedAt<request.requestedAt&&!recipient.revokedAt,'ESTABLISHED_MOBILE_REQUIRED');
 requireThat(request.identityRef&&Number.isSafeInteger(request.identityCheckedAt)&&request.identityCheckedAt>=request.requestedAt&&request.identityCheckedAt<=now&&now-request.identityCheckedAt<=300000,'FRESH_IDENTITY_CHECK_REQUIRED');
 requireThat(request.approval?.jobId===request.jobId&&request.approval.destinationRef===recipient.destinationRef&&Number.isSafeInteger(request.approval.expiresAt)&&request.approval.expiresAt>now&&typeof recipient.destinationRef==='string'&&recipient.destinationRef.length>0,'EXACT_APPROVAL_REQUIRED');
 requireThat(/^[A-Za-z0-9_-]{43}$/.test(request.code||'')&&Number.isSafeInteger(request.expiresAt)&&request.expiresAt-now>=60000&&request.expiresAt-now<=900000,'CODE_OR_EXPIRY_INVALID');
}
// Construct only a single-segment, code-only payload. No names, email, links,
// clinical data or arbitrary message body. Never log or persist this return value.
export function twilioRecoveryPayload(request,recipient,sender,now){
 validateSmsRequest(request,recipient,now);
 requireThat(/^[A-Za-z][A-Za-z0-9]{0,10}$/.test(sender||''),'INVALID_BRANDED_SENDER');
 const seconds=Math.floor((request.expiresAt-now)/1000);
 const body=`PhysioSidekick ${request.purpose==='recovery'?'recovery':'setup'} code: ${request.code}. Expires in ${Math.ceil(seconds/60)} min. Do not share.`;
 requireThat(body.length<=160&&/^[A-Za-z0-9 _.:\-]+$/.test(body),'ONE_SEGMENT_REQUIRED');
 return new URLSearchParams({To:recipient.phone,From:sender,Body:body,ValidityPeriod:String(seconds),ContentRetention:'discard',AddressRetention:'obfuscate'});
}
async function recipientKey(secret,number){
 requireThat(typeof secret==='string'&&secret.length>=32,'BUDGET_SECRET_REQUIRED');
 const encoder=new TextEncoder(),key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const bytes=new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode('sms-recipient:v1:'+number)));
 return [...bytes].map(x=>x.toString(16).padStart(2,'0')).join('');
}
// Tests/offline operator preparation only. A mock adapter must be explicitly
// injected. Never falls back to fetch, a provider SDK or a live credential.
export async function rehearseRecoverySms({db,budgetSecret,adapter,request,recipient,sender='PhysioSide',now=Date.now()}){
 requireThat(adapter?.simulated===true&&typeof adapter.deliver==='function','SIMULATED_TRANSPORT_REQUIRED');
 const payload=twilioRecoveryPayload(request,recipient,sender,now),key=await recipientKey(budgetSecret,recipient.phone);
 const date=new Date(now).toISOString(),day=date.slice(0,10),month=date.slice(0,7);
 let reservation;
 try{
  reservation=await db.prepare(`INSERT INTO sms_recovery_attempts(job_id,recipient_key,utc_day,utc_month,reserved_at,status)
   SELECT ?,?,?,?,?,'reserved' WHERE NOT EXISTS(SELECT 1 FROM sms_recovery_attempts WHERE job_id=?)
   AND (SELECT COUNT(*) FROM sms_recovery_attempts WHERE utc_day=?)<?
   AND (SELECT COUNT(*) FROM sms_recovery_attempts WHERE utc_month=?)<?
   AND (SELECT COUNT(*) FROM sms_recovery_attempts WHERE recipient_key=? AND utc_day=?)<?
   AND NOT EXISTS(SELECT 1 FROM sms_recovery_attempts WHERE recipient_key=? AND reserved_at>?)
   ON CONFLICT(job_id) DO NOTHING RETURNING job_id`).bind(request.jobId,key,day,month,now,request.jobId,day,SMS_LIMITS.perDay,month,SMS_LIMITS.perMonth,key,day,SMS_LIMITS.perRecipientDay,key,now-SMS_LIMITS.cooldownMs).first();
 }catch{return denied('BUDGET_UNAVAILABLE');}
 if(!reservation)return denied('BUDGET_OR_DUPLICATE_BLOCKED');
 // An uncertain or failed attempt retains its budget slot. Never retry a timed
 // out POST automatically: the provider may already have accepted/charged it.
 let status='unknown';
 try{const result=await adapter.deliver(payload);if(['accepted','delivered','failed'].includes(result?.status))status=result.status;}catch{}
 try{await db.prepare('UPDATE sms_recovery_attempts SET status=? WHERE job_id=?').bind(status,request.jobId).run();}catch{return denied('RECEIPT_UNCONFIRMED');}
 return {accepted:status==='accepted'||status==='delivered',delivered:status==='delivered',jobId:request.jobId,status};
}
