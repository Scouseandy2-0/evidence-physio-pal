// Exact approved main table only. No SQL execution or provider client here.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
export const account='671951196d158c64338d275cbf853653',worker='physiosidekick-preview',database='c8e0f027-6af8-420a-891d-5a6bd80b1fbd';
export const stable='8e5e9152-beda-46c1-8514-1da1b4c9df39',floor='8a1c5c2e-549b-4434-9157-b684f9aaf0eb';
export const schemaSHA256='7e5eedf485863f6d3284786866b75df4ab873093474e966f7787e24428894d04';
export const schemaReadSQL="SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name; PRAGMA table_info(accounts); PRAGMA table_info(workspaces); SELECT count(*) AS n FROM accounts; SELECT count(*) AS n,coalesce(sum(length(data)),0) AS bytes,coalesce(sum(revision),0) AS revisions FROM workspaces; PRAGMA foreign_key_check(accounts); PRAGMA foreign_keys;";
export const preferenceReadSQL="SELECT sql FROM sqlite_master WHERE type='table' AND name='account_career_preferences'; PRAGMA table_info(account_career_preferences); PRAGMA foreign_key_list(account_career_preferences); SELECT count(*) AS n FROM account_career_preferences; PRAGMA foreign_key_check(account_career_preferences);";
export const hash=x=>createHash('sha256').update(x).digest('hex');
const normalSQL=x=>x.replace(/--[^\n]*/g,'').replace(/\bIF\s+NOT\s+EXISTS\b/gi,'').replace(/\s+/g,'').replace(/;$/,'').toLowerCase();
export function inspectBaseSchema(results){
 assert.equal(results.length,7);const rows=results.map(x=>x.results);assert.ok(rows.every(Array.isArray));assert.deepEqual(rows[5],[]);assert.equal(rows[6][0].foreign_keys,1);
 const columns=new Map(rows[1].map(x=>[x.name,x]));
 for(const [name,type]of Object.entries({id:'TEXT',disabled_at:'INTEGER'})){assert.equal(columns.get(name)?.type.toUpperCase(),type);}
 assert.equal(columns.get('id').pk,1);assert.equal(columns.get('id').notnull,1);
 const ws=new Map(rows[2].map(x=>[x.name,x]));for(const [name,type]of Object.entries({owner_id:'TEXT',data:'TEXT',revision:'INTEGER',updated_at:'TEXT'}))assert.equal(ws.get(name)?.type.toUpperCase(),type);
 assert.equal(ws.get('owner_id').pk,1);
 const pref=rows[0].filter(x=>x.tbl_name==='account_career_preferences');assert.ok(pref.every(x=>x.type==='table'),'Unexpected preference index/trigger/view.');assert.ok(pref.length<=1);
 return {existingPreferenceTable:pref.length===1,unchangedSchema:rows[0].filter(x=>x.tbl_name!=='account_career_preferences'),accounts:rows[3],workspace:rows[4]};
}
export function inspectCareerTable(results,schema){
 assert.equal(hash(schema),schemaSHA256);assert.equal(results.length,5);const r=results.map(x=>x.results);
 assert.equal(r[0].length,1);assert.equal(normalSQL(r[0][0].sql),normalSQL(schema.toString()));
 assert.deepEqual(r[1].map(x=>({name:x.name,type:x.type.toUpperCase(),notnull:x.notnull,pk:x.pk,dflt_value:x.dflt_value})),[
  {name:'account_id',type:'TEXT',notnull:1,pk:1,dflt_value:null},{name:'choice',type:'TEXT',notnull:1,pk:0,dflt_value:null},{name:'revision',type:'INTEGER',notnull:1,pk:0,dflt_value:null}]);
 assert.equal(r[2].length,1);const fk=r[2][0];assert.equal(fk.table,'accounts');assert.equal(fk.from,'account_id');assert.equal(fk.to,'id');assert.equal(fk.on_delete.toUpperCase(),'CASCADE');
 assert.ok(Number.isSafeInteger(r[3][0].n)&&r[3][0].n>=0);assert.deepEqual(r[4],[]);return {shapeAndCascadeVerified:true,foreignKeysVerified:true,rows:r[3][0].n};
}
export function assertCareerMainWrite(p,method,body){
 assert.equal(method,'POST');const main='/workers/scripts/'+worker;
 if(p==='/d1/database/'+database+'/query'){
  assert.deepEqual(Object.keys(body),['sql']);assert.equal(typeof body.sql,'string');
  assert.ok([schemaReadSQL,preferenceReadSQL].includes(body.sql)||hash(body.sql)===schemaSHA256,'Unapproved main SQL.');return;
 }
 assert.ok([main+'/assets-upload-session',main+'/versions?bindings_inherit=strict','/workers/assets/upload?base64=true'].includes(p),'Write outside approved schema/inactive-candidate scope.');
}
