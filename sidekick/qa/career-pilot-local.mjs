// Smoke the new sealed-code delta with real SQLite and unchanged authentication.
// This is local package validation, never hosted/device acceptance.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const folder=resolve(process.argv[2]);
const client=JSON.parse(await readFile(join(folder,'client.json'))),secrets=JSON.parse(await readFile(join(folder,'secrets.json')));
const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');sqlite.exec(await readFile(join(folder,'seed.sql'),'utf8'));
const statement=(sql,args=[])=>({
 bind:(...args)=>statement(sql,args),
 first:async()=>sqlite.prepare(sql).get(...args)??null,
 all:async()=>({results:sqlite.prepare(sql).all(...args)}),
 run:async()=>({success:true,meta:sqlite.prepare(sql).run(...args)})
});
const env={...secrets,DB:{prepare:statement,batch:async items=>{
 sqlite.exec('BEGIN');try{const result=[];for(const item of items)result.push(await item.all());sqlite.exec('COMMIT');return result;}catch(e){sqlite.exec('ROLLBACK');throw e;}
}},PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},ASSETS:{fetch:async()=>new Response('fixture asset')}};
const candidate=(await import(pathToFileURL(join(folder,'candidate/worker.mjs')))).default;
const floor=(await import(pathToFileURL(join(folder,'rollback/worker.mjs')))).default;
const jars=client.accounts.map(()=>new Map());let phase=candidate;
const send=async(index,path,method='GET',data)=>{
 const headers={'x-sidekick-qa':client.token,origin:client.host,'sec-fetch-site':'same-origin',cookie:[...jars[index]].map(([k,v])=>k+'='+v).join(';')};
 let body;if(data){headers['content-type']=typeof data==='string'?'application/x-www-form-urlencoded':'application/json';body=typeof data==='string'?data:JSON.stringify(data);}
 const response=await phase.fetch(new Request(client.host+path,{method,headers,body}),env,{});
 for(const cookie of response.headers.getSetCookie()){const pair=cookie.split(';')[0],at=pair.indexOf('=');jars[index].set(pair.slice(0,at),pair.slice(at+1));}
 return response;
};
try{
 for(const [index,account]of client.accounts.entries()){
  assert.equal((await send(index,'/__preview/login','POST',new URLSearchParams({password:client.gate,next:'/'}).toString())).status,303);
  assert.equal((await send(index,'/__preview/account/login','POST',new URLSearchParams({email:account.email,password:account.password,next:'/'}).toString())).status,303);
 }
 const read=async index=>(await send(index,'/api/career-preference')).json();
 assert.equal((await (await send(1,'/api/workspace')).json()).account.careerPreferences,true,
  'The actual sealed workspace response must advertise the enabled career capability');
 const member=client.accounts[1].id;
 assert.deepEqual(await read(1),{accountId:member,choice:'',revision:0});
 assert.equal((await send(1,'/api/career-preference','PUT',{accountId:member,choice:'student',revision:0})).status,200);
 assert.equal((await send(1,'/api/career-preference','PUT',{accountId:member,choice:'advanced',revision:0})).status,409);
 assert.equal((await read(0)).choice,'');
 const first=await (await send(1,'/api/account/export')).json();assert.equal(first.preferences.careerPathway,'student');
 phase=floor;
 assert.equal((await send(1,'/api/career-preference')).status,503);
 assert.equal((await (await send(1,'/api/workspace')).json()).account.careerPreferences,undefined);
 assert.equal((await (await send(1,'/api/account/export')).json()).preferences.careerPathway,'student');
 assert.equal((await send(1,'/api/account/delete','POST',{confirm:'DELETE',password:client.accounts[1].password})).status,200);
 assert.equal(sqlite.prepare('SELECT count(*) n FROM account_career_preferences WHERE account_id=?').get(member).n,0);
 assert.equal(sqlite.prepare('SELECT count(*) n FROM accounts').get().n,1);
 console.log('LOCAL SEALED DELTA PASSED: normal gate/account login, preference route/CAS/isolation, flags-off export and account deletion cascade.');
}finally{sqlite.close();}
