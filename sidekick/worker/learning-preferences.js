import {studentUnits,learningPacks} from '../web/learning-library.js';
const catalog={unitBookmarks:studentUnits.map(x=>x.id),packBookmarks:learningPacks.map(x=>x.id)};
const goals=[0,30,60,120,240,480];
const headers={'cache-control':'no-store, private','vary':'Cookie','x-content-type-options':'nosniff'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
const revisionOK=n=>Number.isSafeInteger(n)&&n>=0&&n<Number.MAX_SAFE_INTEGER;
const validList=(list,allowed)=>Array.isArray(list)&&list.length<=allowed.length
 &&new Set(list).size===list.length&&list.every(x=>allowed.includes(x));
const validGoal=n=>goals.includes(n);
export const learningPreferencesEnabled=env=>env.LEARNING_PREFERENCE_SYNC==='true'&&env.ACCOUNT_MODE==='multi';

async function readBounded(request) {
 const reader=request.body?.getReader();
 if(!reader)throw Error();
 let count=0,text='';
 const decoder=new TextDecoder('utf-8',{fatal:true});
 for(;;){
  const {done,value}=await reader.read();
  if(done)break;
  count+=value.byteLength;
  if(count>2048){await reader.cancel();throw Error();}
  text+=decoder.decode(value,{stream:true});
 }
 return JSON.parse(text+decoder.decode());
}
const decodeList=(raw,key)=>{
 const list=JSON.parse(raw);
 if(!Array.isArray(list)||list.some(value=>typeof value!=='string'))throw Error();
 // A later catalogue may retire IDs. They remain inert and can be removed
 // on the next edit; a removed title is never accepted as a new bookmark.
 return [...new Set(list.filter(id=>catalog[key].includes(id)))];
};
const snapshot=(row,accountId)=>{
 if(!validGoal(row.goal_minutes)||!revisionOK(row.revision))throw Error();
 return {accountId,revision:row.revision,goalMinutes:row.goal_minutes,
  unitBookmarks:decodeList(row.unit_bookmarks,'unitBookmarks'),packBookmarks:decodeList(row.pack_bookmarks,'packBookmarks')};
};
export async function learningPreferencesAPI(request,env) {
 const id=request.headers.get('oai-authenticated-user-id');
 if(!id||!request.headers.get('oai-authenticated-user-email'))return reply({error:'Sign in to use account learning preferences.'},401);
 if(!learningPreferencesEnabled(env))return reply({error:'Account learning preference sync is off.',code:'LEARNING_SYNC_DISABLED'},503);
 if(!['GET','PUT'].includes(request.method))return new Response(null,{status:405,headers:{...headers,allow:'GET, PUT'}});
 if(request.headers.get('sec-fetch-site')==='cross-site'||(request.method==='PUT'&&request.headers.get('origin')!==new URL(request.url).origin))
  return reply({error:'Request origin does not match.'},403);
 try {
  if(request.method==='GET'){
   const row=await env.DB.prepare(`SELECT COALESCE(p.revision,0) AS revision, COALESCE(p.goal_minutes,0) AS goal_minutes,
    COALESCE(p.unit_bookmarks,'[]') AS unit_bookmarks, COALESCE(p.pack_bookmarks,'[]') AS pack_bookmarks
    FROM accounts a LEFT JOIN account_learning_preferences p ON a.id=p.account_id WHERE a.id=? AND a.disabled_at IS NULL`).bind(id).first();
   return row?reply(snapshot(row,id)):reply({error:'Account unavailable.'},401);
  }
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return reply({error:'Expected JSON.'},415);
  let data;try{data=await readBounded(request);}catch{return reply({error:'Invalid learning preferences.'},400);}
  if(data?.accountId!==id)return reply({error:'The signed-in account changed.'},409);
  if(Object.keys(data).length!==5||!revisionOK(data.revision)||!validGoal(data.goalMinutes)
   ||!validList(data.unitBookmarks,catalog.unitBookmarks)||!validList(data.packBookmarks,catalog.packBookmarks))return reply({error:'Invalid learning preferences.'},400);
  const params=[data.goalMinutes,JSON.stringify(data.unitBookmarks),JSON.stringify(data.packBookmarks),id];
  const row=data.revision===0
   ?await env.DB.prepare(`INSERT INTO account_learning_preferences (goal_minutes,unit_bookmarks,pack_bookmarks,account_id,revision)
     SELECT ?,?,?,id,1 FROM accounts WHERE id=? AND disabled_at IS NULL ON CONFLICT(account_id) DO NOTHING RETURNING revision`).bind(...params).first()
   :await env.DB.prepare(`UPDATE account_learning_preferences SET goal_minutes=?,unit_bookmarks=?,pack_bookmarks=?,revision=revision+1
     WHERE account_id=? AND revision=? AND EXISTS(SELECT 1 FROM accounts WHERE id=? AND disabled_at IS NULL) RETURNING revision`).bind(...params,data.revision,id).first();
  return row?reply({...data,revision:row.revision}):reply({error:'Learning preferences changed on another device or the account is unavailable. Reload and try again.'},409);
 }catch{return reply({error:'Account learning preferences are temporarily unavailable.'},503);}
}

export async function exportLearningPreferences(DB,id) {
 const table=await DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").bind('account_learning_preferences').first();
 if(!table)return undefined;
 const row=await DB.prepare('SELECT revision,goal_minutes,unit_bookmarks,pack_bookmarks FROM account_learning_preferences WHERE account_id=?').bind(id).first();
 if(!row)return undefined;
 // Keep stored (including retired) bookmark IDs in the private data export.
 return {goalMinutes:row.goal_minutes,unitBookmarks:JSON.parse(row.unit_bookmarks),packBookmarks:JSON.parse(row.pack_bookmarks)};
}
