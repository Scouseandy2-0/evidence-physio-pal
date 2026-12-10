const headers={'cache-control':'no-store, private','vary':'Cookie','x-content-type-options':'nosniff'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
import {validCareerPathway} from '../web/career-pathways.js';
const validChoice=value=>value===''||validCareerPathway(value);
export const careerPreferencesEnabled=env=>env.CAREER_PREFERENCE_SYNC==='true'&&env.ACCOUNT_MODE==='multi';
const validRevision=value=>Number.isSafeInteger(value)&&value>=0&&value<Number.MAX_SAFE_INTEGER;

async function requestData(request) {
  const reader=request.body?.getReader();if(!reader)throw Error();
  let bytes=0, text='';
  const decoder=new TextDecoder('utf-8',{fatal:true});
  while(true){
    const {done,value}=await reader.read();if(done)break;
    bytes+=value.byteLength;if(bytes>512){await reader.cancel();throw Error();}
    text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
}

export async function careerPreferencesAPI(request,env={}) {
  const accountId=request.headers.get('oai-authenticated-user-id');
  if(!accountId||!request.headers.get('oai-authenticated-user-email'))
    return reply({error:'Sign in to use account career preferences.'},401);
  if(env.CAREER_PREFERENCE_SYNC!=='true'||env.ACCOUNT_MODE!=='multi')
    return reply({error:'Account career preference sync is not enabled.',code:'CAREER_SYNC_DISABLED'},503);
  if(!['GET','PUT'].includes(request.method))return new Response(null,{status:405,headers:{...headers,allow:'GET, PUT'}});
  if(request.headers.get('sec-fetch-site')==='cross-site'||
    (request.method==='PUT'&&request.headers.get('origin')!==new URL(request.url).origin))
    return reply({error:'Request origin does not match.'},403);
  try {
    if(request.method==='GET'){
      const row=await env.DB.prepare(`SELECT COALESCE(p.choice,'') AS choice, COALESCE(p.revision,0) AS revision
        FROM accounts a LEFT JOIN account_career_preferences p ON p.account_id=a.id
        WHERE a.id=? AND a.disabled_at IS NULL`).bind(accountId).first();
      if(!row)return reply({error:'Account unavailable.'},401);
      if(!validChoice(row.choice)||!validRevision(row.revision))throw Error();
      return reply({accountId,choice:row.choice,revision:row.revision});
    }
    if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return reply({error:'Expected JSON.'},415);
    let body;try{body=await requestData(request);}catch{return reply({error:'Invalid career preference.'},400);}
    if(body?.accountId!==accountId)return reply({error:'The signed-in account changed. Reload before saving.'},409);
    if(!validChoice(body.choice)||!validRevision(body.revision)||body.revision>=Number.MAX_SAFE_INTEGER-1||Object.keys(body).length!==3)
      return reply({error:'Invalid career preference.'},400);
    const row=body.revision===0
      ?await env.DB.prepare(`INSERT INTO account_career_preferences(account_id,choice,revision)
         SELECT id,?,1 FROM accounts WHERE id=? AND disabled_at IS NULL
         ON CONFLICT(account_id) DO NOTHING RETURNING revision`).bind(body.choice,accountId).first()
      :await env.DB.prepare(`UPDATE account_career_preferences SET choice=?,revision=revision+1
         WHERE account_id=? AND revision=? AND EXISTS (SELECT 1 FROM accounts WHERE id=? AND disabled_at IS NULL)
         RETURNING revision`).bind(body.choice,accountId,body.revision,accountId).first();
    if(!row)return reply({error:'Career preference changed or account unavailable. Reload before trying again.'},409);
    return reply({accountId,choice:body.choice,revision:row.revision});
  }catch{return reply({error:'Account career preferences are temporarily unavailable.'},503);}
}

// The account data export keeps including a stored preference when the pilot
// is paused. An environment that never applied the additive schema is fine.
export async function exportCareerPreference(DB,accountId) {
  const table=await DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").bind('account_career_preferences').first();
  if(!table)return undefined;
  const row=await DB.prepare('SELECT choice FROM account_career_preferences WHERE account_id=?').bind(accountId).first();
  if(!row)return undefined;
  if(!validChoice(row.choice))throw Error('Invalid stored preference');
  return {careerPathway:row.choice||null};
}
