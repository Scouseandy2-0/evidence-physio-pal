// Isolated candidate runtime. No HTTP route, credential access or deployment.
const assert=Object.assign((ok,message)=>{if(!ok)throw Error(message||'Migration invariant failed');},{equal:(a,b,message)=>{if(a!==b)throw Error(message||'Migration invariant failed');},deepEqual:(a,b,message)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(message||'Migration invariant failed');},match:(s,re)=>{if(!re.test(s))throw Error('Fictional fixture scope required');},ok:(v,message)=>{if(!v)throw Error(message||'Migration invariant failed');}});
const tables=['memberships','billing_events','billing_event_claims','billing_reconciliation_state','billing_schema_migrations'];
const migrationName='0013_billing_reliability.sql';
const all=async(DB,q,...args)=>(await DB.prepare(q).bind(...args).all()).results;
async function dbShape(DB){const result=[];for(const name of tables)result.push(...await all(DB,"SELECT type,name,tbl_name,sql FROM sqlite_master WHERE tbl_name=? AND sql IS NOT NULL ORDER BY type,name",name));return result;}
function same(a,b){return JSON.stringify(a)===JSON.stringify(b);}
export async function applyBillingMigrationLocal(DB,plan,{fictionalFixture,now=Date.now()}={}){
 assert.match(fictionalFixture||'',/^fictional-billing-[a-z0-9-]+$/);assert.equal(plan.hostedApplyAllowed,false);assert.equal(plan.name,migrationName);
 const names=await all(DB,'SELECT name FROM d1_migrations ORDER BY id');
 assert.ok(!names.some(r=>r.name==='0009_password_rehash.sql'),'Rejected migration present');
 const expected=plan.baseline.map(s=>s.name);const existing=names.map(r=>r.name);const complete=existing.includes(plan.name);
 assert.deepEqual(existing,complete?[...expected,plan.name]:expected,'Unaccepted migration order or missing predecessor');
 const current=await dbShape(DB);
 if(complete){assert.ok(same(current,plan.after),'Completed migration schema drift');const row=await DB.prepare('SELECT sha256 FROM billing_schema_migrations WHERE name=?').bind(plan.name).first();assert.equal(row?.sha256,plan.sqlSHA256,'Completed migration checksum drift');return {changed:false};}
 assert.ok(same(current,plan.before),'Partial, pre-existing or incompatible billing schema; stop for review');
 // DDL and both journals commit together. A failed batch must leave no partial state.
 const work=[...plan.statements.map(q=>DB.prepare(q)),DB.prepare('INSERT INTO billing_schema_migrations(name,sha256,applied_at) VALUES(?,?,?)').bind(plan.name,plan.sqlSHA256,now),DB.prepare('INSERT INTO d1_migrations(name) VALUES(?)').bind(plan.name)];
 try{await DB.batch(work);}catch(error){
  // Concurrent winner or lost response can be accepted only after all postconditions.
  const after=await dbShape(DB);const row=after.some(r=>r.name==='billing_schema_migrations')?await DB.prepare('SELECT sha256 FROM billing_schema_migrations WHERE name=?').bind(plan.name).first():null;
  if(!same(after,plan.after)||row?.sha256!==plan.sqlSHA256)throw error;
  const migrated=await all(DB,'SELECT name FROM d1_migrations ORDER BY id');assert.deepEqual(migrated.map(r=>r.name),[...expected,plan.name]);return {changed:false,reconciledAfterAmbiguousResponse:true};
 }
 assert.ok(same(await dbShape(DB),plan.after),'Post-migration billing schema mismatch');return {changed:true};
}
