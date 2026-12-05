import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {crossrefNoticeStatus,lookupCrossrefStatus,reserveCrossref,CROSSREF_DAILY_LIMIT} from '../worker/crossref.js';
import {readPublicationJSON,researchAPI} from '../worker/research.js';
import {libraryPreferencesAPI,exportLibraryPreference} from '../worker/library-preferences.js';

const dbAPI=db=>({prepare:sql=>({bind:(...args)=>({
 first:async()=>db.prepare(sql).get(...args)??null,run:async()=>db.prepare(sql).run(...args)
})})});
const data=(DOI,notices=[])=>({status:'ok','message-type':'work',message:{DOI,'updated-by':notices,abstract:'not copied'}});
const n=(type,DOI,source='publisher')=>({type,DOI,source});
test('Crossref matches the exact DOI and distinguishes notices from unknowns',()=>{
 const doi='10.1234/original';
 assert.equal(crossrefNoticeStatus(data(doi),doi).status,'unknown');
 assert.equal(crossrefNoticeStatus(data(doi,[n('correction','10.1234/fix')]),doi).status,'corrected');
 const duplicate=[n('retraction','10.1234/withdrawn','retraction-watch'),n('retraction','10.1234/withdrawn')];
 assert.equal(crossrefNoticeStatus(data(doi,duplicate),doi).status,'retracted');
 assert.deepEqual(crossrefNoticeStatus(data(doi,duplicate),doi).notices,[{kind:'retraction',doi:'10.1234/withdrawn',source:'retraction-watch'}]);
 assert.equal(crossrefNoticeStatus(data(doi,[...duplicate,n('reinstatement','10.1234/reinstate')]),doi).status,'unknown');
 assert.equal(crossrefNoticeStatus(data(doi,[n('withdrawal','10.1234/other')]),doi).status,'withdrawn');
 assert.equal(crossrefNoticeStatus(data(doi,[n('expression of concern','10.1234/other')]),doi).status,'concern');
 assert.equal(crossrefNoticeStatus(data(doi,[n('retraction','https://bad.invalid')]),doi).incomplete,true);
 const notice=data(doi);notice.message['update-to']=[n('retraction','10.1234/separate-paper')];
 assert.equal(crossrefNoticeStatus(notice,doi).status,'unknown');
 assert.throws(()=>crossrefNoticeStatus(data('10.1234/mismatch'),doi),/did not match/);
});
test('Crossref request is exact, privately budgeted, does not follow redirects, and backs off',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(readFileSync('drizzle/0008_publication_budgets.sql','utf8'));const DB=dbAPI(db);
 const env={DB,CROSSREF_DOI_STATUS:'true'};
 const calls=[];
 const fetch=async(url,opts)=>{calls.push(url);assert.equal(url.origin,'https://api.crossref.org');assert.equal(opts.redirect,'manual');assert.equal(opts.credentials,'omit');assert.equal(url.searchParams.get('mailto'),'support@physiosidekick.com');return Response.json(data('10.1234/doi',[]),{headers:{'cache-control':'no-store'}});};
 assert.equal((await lookupCrossrefStatus('text query',env,readPublicationJSON,fetch)).status,400);
 assert.equal(calls.length,0);
 const r=await lookupCrossrefStatus('10.1234/doi',env,readPublicationJSON,fetch);
 assert.equal((await r.json()).status,'unknown');
 assert.equal(await reserveCrossref(DB),false);
 assert.equal(calls.length,1);
 db.exec('DELETE FROM publication_budgets');
 const busy=await lookupCrossrefStatus('10.1234/busy',env,readPublicationJSON,async()=>new Response('',{status:429,headers:{'retry-after':'180'}}));
 assert.equal(busy.status,429);
 assert.equal(busy.headers.get('retry-after'),'180');
 assert.equal(await reserveCrossref(DB,Date.now()+120000),false);
 db.exec('DELETE FROM publication_budgets');
 assert.equal((await lookupCrossrefStatus('10.1234/out',env,readPublicationJSON,async()=>new Response(null,{status:301,headers:{location:'https://not-crossref.invalid/'}}))).status,503);
 db.exec('DELETE FROM publication_budgets');
 const base=Date.parse('2026-12-05T12:00:00Z');
 for(let i=0;i<CROSSREF_DAILY_LIMIT;i++)assert.equal(await reserveCrossref(DB,base+i*16000),true);
 assert.equal(await reserveCrossref(DB,base+30*16000),false);
 assert.equal(await reserveCrossref(DB,base+86400000),true);
});
test('Crossref adapter is opt-in and feature off performs no DB or provider work',async()=>{
 const req=()=>new Request('https://sidekick.example/api/research',{method:'POST',headers:{
 'origin':'https://sidekick.example','content-type':'application/json','oai-authenticated-user-id':'qa','oai-authenticated-user-email':'qa@example.invalid'},
 body:JSON.stringify({provider:'crossref-doi-status',term:'10.1234/qa'})});
 const r=await researchAPI(req(),{DB:{prepare(){throw Error('Must not call database');}}});
 assert.equal(r.status,503);assert.equal((await r.json()).status,'unknown');
});
test('library preferences sync independently, protect against stale writes, export and cascade on deletion',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec("PRAGMA foreign_keys=ON;CREATE TABLE accounts(id TEXT PRIMARY KEY,disabled_at INTEGER);INSERT INTO accounts(id) VALUES('a'),('b');");
 const env={LIBRARY_PREFERENCE_SYNC:'true',ACCOUNT_MODE:'multi',DB:dbAPI(db)};
 assert.equal(await exportLibraryPreference(env.DB,'a'),undefined);
 db.exec(readFileSync('db/library-preferences-pilot.sql','utf8'));
 const req=(method,who,body,origin='https://sidekick.example')=>new Request('https://sidekick.example/api/library-preference',{
 method,headers:{origin,'content-type':'application/json',...(who?{'oai-authenticated-user-id':who,'oai-authenticated-user-email':'qa@example.invalid'}:{})},
 ...(body?{body:JSON.stringify(body)}:{})});
 const put=(who,choice,revision,accountId=who)=>libraryPreferencesAPI(req('PUT',who,{accountId,choice,revision}),env);
 const get=who=>libraryPreferencesAPI(req('GET',who),env);
 assert.equal((await get('')).status,401);
 assert.equal((await libraryPreferencesAPI(req('GET','a'),{...env,LIBRARY_PREFERENCE_SYNC:'false'})).status,503);
 assert.equal((await libraryPreferencesAPI(req('PUT','a',{accountId:'a',choice:'nhs',revision:0},'https://elsewhere.example'),env)).status,403);
 assert.deepEqual(await (await get('a')).json(),{accountId:'a',choice:'',revision:0});
 assert.equal((await put('a','nhs',0,'b')).status,409);
 assert.equal((await put('a','https://bad.invalid',0)).status,400);
 assert.equal((await put('a','nhs',0)).status,200);
 assert.deepEqual(await (await get('a')).json(),{accountId:'a',choice:'nhs',revision:1});
 assert.deepEqual(await (await get('b')).json(),{accountId:'b',choice:'',revision:0});
 assert.equal((await put('a','athens',0)).status,409);
 assert.deepEqual(await exportLibraryPreference(env.DB,'a'),{libraryRoute:'nhs'});
 assert.equal((await put('a','',1)).status,200);
 assert.deepEqual(await (await get('a')).json(),{accountId:'a',choice:'',revision:2});
 assert.equal((await put('a','nhs',1)).status,409);
 db.exec("UPDATE accounts SET disabled_at=1 WHERE id='a'");
 assert.equal((await put('a','nhs',2)).status,409);
 assert.equal((await get('a')).status,401);
 db.exec("DELETE FROM accounts WHERE id='a'");
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM account_library_preferences').get().n,0);
});
