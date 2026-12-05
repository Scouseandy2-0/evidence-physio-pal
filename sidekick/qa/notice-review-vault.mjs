// In-memory QA approval retention. Accepts a digest, never message or identity data.
import {randomUUID} from 'node:crypto';
const digestPattern=/^[a-f0-9]{64}$/;
export function createNoticeReviewVault({limit=16,ttl=120}={}){
 if(!Number.isInteger(limit)||limit<1||limit>64||!Number.isInteger(ttl)||ttl<1||ttl>300)
  throw Error('NOTICE_REVIEW_VAULT_CONFIG_INVALID');
 const entries=new Map();
 let highWater=0;
 function prune(now){
  if(!Number.isSafeInteger(now)||now<1||now>Number.MAX_SAFE_INTEGER-300)
   throw Error('NOTICE_REVIEW_CLOCK_INVALID');
  highWater=Math.max(now,highWater);
  for(const [token,entry] of entries)if(entry.expires<=highWater)entries.delete(token);
  return highWater;
 }
 return {
  issue(digest,now){
   const time=prune(now);
   if(typeof digest!=='string'||!digestPattern.test(digest))throw Error('NOTICE_REVIEW_DIGEST_REQUIRED');
   if(entries.size>=limit)throw Error('NOTICE_REVIEW_LIMIT_REACHED');
   const token=randomUUID();
   entries.set(token,{digest,expires:time+ttl});
   return token;
  },
  take(token,now){
   prune(now);
   const entry=entries.get(token);
   if(!entry)return null;
   entries.delete(token);
   return {digest:entry.digest,expires:entry.expires};
  },
  status(now){prune(now);return {pending:entries.size,limit};}
 };
}
