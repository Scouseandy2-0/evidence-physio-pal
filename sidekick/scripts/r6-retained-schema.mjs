// Fixed fictional SQL plan. No provider transport or credentials.
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {digest,canonical,closed,requireProof as need,privateFile} from './r6-operational-io.mjs';
import {verifySchemaArtifacts,classifyInitialization,SCHEMA_MANIFEST_SHA256} from './r6-retained-worker-d1-contract.mjs';
import {RETAINED} from './r6-retained-anchors.mjs';
const base=new URL('../qa/candidates/r6-retained-d1-2026-12-13/',import.meta.url);
export async function schemaFiles(){const bytes=await readFile(new URL('schema-manifest.json',base)),manifest=JSON.parse(bytes),files={};for(const n of Object.keys(manifest.files))files[n]=await readFile(new URL(n,base));verifySchemaArtifacts(bytes,files);return {manifest,files};}
export async function privateSeedFromReviewedFixture(folder){
 const source=await privateFile(join(folder,'seed.sql')),{manifest,files}=await schemaFiles(),db=new DatabaseSync(':memory:');
 try{db.exec(source.toString());const rows=db.prepare('SELECT id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at FROM accounts ORDER BY id').all();
  need(rows.length===2,'TWO_FICTIONAL_ACCOUNTS_REQUIRED');const params=rows.map(row=>Object.values(row));
  const seed={account:RETAINED.account,databaseId:RETAINED.databaseId,templateSHA256:digest(files['03-fictional-account.template.sql']),params};validateSeed(seed,manifest,files);
  const bytes=Buffer.from(JSON.stringify(seed)+'\n');await writeFile(join(folder,'schema-seed.private.json'),bytes,{flag:'wx',mode:0o600});return {privateSeedSHA256:digest(bytes),schemaManifestSHA256:SCHEMA_MANIFEST_SHA256,databaseId:RETAINED.databaseId,fictionalAccounts:2};
 }finally{db.close();}
}
export function validateSeed(seed,manifest,files){
 closed(seed,['account','databaseId','templateSHA256','params']);need(seed.account===RETAINED.account&&seed.databaseId===RETAINED.databaseId&&seed.templateSHA256===digest(files['03-fictional-account.template.sql'])&&Array.isArray(seed.params)&&seed.params.length===2,'EXACT_PRIVATE_SEED_REQUIRED');
 const wanted=[...manifest.fictionalAccounts].sort((a,b)=>a.id.localeCompare(b.id));
 for(const [i,p]of seed.params.entries()){need(Array.isArray(p)&&p.length===9&&p[0]===wanted[i].id&&p[1]===wanted[i].email&&p[2]==='Fictional R6 verification'&&p[3]===wanted[i].role&&/^[A-Za-z0-9_-]{43}$/.test(p[4])&&/^[A-Za-z0-9_-]{22}$/.test(p[5])&&p[6]===100000&&Number.isSafeInteger(p[7])&&p[7]===p[8],'FICTIONAL_SEED_CONTENT_HOLD');}
 return true;
}
export async function schemaPlan(folder,expectedSeedHash){
 const {manifest,files}=await schemaFiles(),bytes=await privateFile(join(folder,'schema-seed.private.json'));need(digest(bytes)===expectedSeedHash,'PRIVATE_SEED_HASH_MISMATCH');const seed=JSON.parse(bytes);validateSeed(seed,manifest,files);
 const tableNames=manifest.objects.filter(x=>x.type==='table').map(x=>x.name);
 const structure={schema:files['04-verify-schema.sql'].toString(),columns:tableNames.map(n=>'PRAGMA table_info("'+n+'");'),foreignKeys:tableNames.map(n=>'PRAGMA foreign_key_list("'+n+'");'),foreignKeyCheck:'PRAGMA foreign_key_check;'};
 return {manifest,files,seed,structure,stages:[{name:'schema_ddl',queries:[{sql:files['01-schema.sql'].toString(),params:[]}]},{name:'schema_ledger',queries:[{sql:files['02-baseline-ledger.sql'].toString(),params:[]}]},{name:'schema_accounts',queries:seed.params.map(params=>({sql:files['03-fictional-account.template.sql'].toString(),params}))}],publicPlan:{account:RETAINED.account,databaseId:RETAINED.databaseId,originalCreatedAt:RETAINED.databaseCreatedAt,schemaManifestSHA256:SCHEMA_MANIFEST_SHA256,privateSeedSHA256:expectedSeedHash,tableCount:14,indexCount:12,optionalMigrations:false}};
}
export function verifyStructure(manifest,{schemaRows,columns,foreignKeys,violations}){
 need(digest(JSON.stringify(manifest,null,2)+'\n')===SCHEMA_MANIFEST_SHA256,'SCHEMA_MANIFEST_PIN_MISMATCH');
 const names=manifest.objects.filter(x=>x.type==='table').map(x=>x.name);
 need(Array.isArray(violations)&&violations.length===0&&Object.keys(columns).sort().join('|')===[...names].sort().join('|')&&Object.keys(foreignKeys).sort().join('|')===[...names].sort().join('|'),'SCHEMA_STRUCTURE_INCOMPLETE');
 const state=classifyInitialization({manifest,schemaRows,ledgerRows:[],accounts:[]});need(state.state==='schema-only','DDL_OBJECTS_MISMATCH');
 const expectedColumns=Object.fromEntries(manifest.tables.map(t=>[t.name,t.columns])),expectedFK=Object.fromEntries(manifest.tables.map(t=>[t.name,t.foreignKeys]));
 need(digest(canonical(columns))===digest(canonical(expectedColumns))&&digest(canonical(foreignKeys))===digest(canonical(expectedFK)),'COLUMN_OR_FOREIGN_KEY_MISMATCH');return {tables:14,indexes:12,foreignKeys:true,violations:0};
}
export function initializationState(manifest,rows){return classifyInitialization({manifest,...rows});}
