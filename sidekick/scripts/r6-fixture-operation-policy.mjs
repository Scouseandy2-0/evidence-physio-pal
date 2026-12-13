// Logical operation policy only. No network, CLI, auth, env or application code.
// A future live adapter must be reviewed separately; this is not a firewall or a
// claim that account-wide credentials become resource-scoped credentials.
import assert from 'node:assert/strict';
const release='983d3cab69900da6e5b1c4055ad9e74e03135c1c8aa851c65b37c81f7844c914';
export const moduleSetPins=Object.freeze({"candidate":"1db0f2fdad41bc13e1602396262c1cd023eff48128425873dc23a9c9960e3650","rollback":"238c29356ea4c1c03da0fbcfe55983d80e9eb7c2be32d0a44de1797d49ce35ce"});
const forbidden=new Set(['c8e0f027-6af8-420a-891d-5a6bd80b1fbd','4ba4483b-fd98-4b1b-84d6-269021c1d895']);
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
const phases={upload_floor:'rollback',upload_candidate:'candidate',deploy_candidate:'candidate',deploy_floor:'rollback',return_candidate:'candidate'};
export class R6FixtureOperationPolicy{
 #plan;#approval;#databases;#calls=new Set();#db=null;#dbVerified=false;#workerAttempted=false;#workerAbsent=false;#closed=false;#seedVerified=false;#failed=false;#versions={};#expectedActive=null;#active=null;
 constructor(plan,approval,now=Date.now()){
  assert.equal(plan.releaseSHA256,release);assert.match(plan.worker,/^physiosidekick-r6-qa-[a-f0-9]{16}$/);
  assert.equal(plan.databaseName,'physiosidekick-r6-db-'+plan.worker.slice(-16));
  assert.notEqual(parseInt(plan.worker.slice(-8),16),76030191);
  assert.ok(Number.isSafeInteger(plan.cutoff)&&plan.cutoff>now&&plan.cutoff<=now+3600000);
  assert.equal(plan.capacityVerified,true);assert.equal(plan.inventoryComplete,true);assert.ok(Array.isArray(plan.existingWorkerNames)&&!plan.existingWorkerNames.includes(plan.worker));
  assert.ok(Array.isArray(plan.existingDatabaseIds)&&plan.existingDatabaseIds.length<10&&plan.existingDatabaseIds.every(uuid));
  assert.ok(digest(plan.seedSQLSHA256));for(const role of ['candidate','rollback']){assert.ok(digest(plan.wrapperSHA256[role]));assert.equal(plan.moduleSetSHA256[role],moduleSetPins[role]);}
  this.#plan=structuredClone(plan);this.#approval=structuredClone(approval);this.#databases=new Set(plan.existingDatabaseIds);
 }
 #fresh(){assert.ok(this.#db&&this.#dbVerified&&!forbidden.has(this.#db)&&!this.#databases.has(this.#db));}
 authorize(operation,input={},now=Date.now()){
  assert.equal(this.#closed,false);assert.equal(this.#approval.resources,true);
  assert.ok(['create_database','seed_database','upload_floor','upload_candidate','deploy_candidate','serve_fixture','deploy_floor','return_candidate','disable_route','delete_worker','delete_database'].includes(operation));
  assert.ok(!this.#calls.has(operation),'No mutation retry or repeated operation');
  const cleanup=['disable_route','delete_worker','delete_database'].includes(operation);
  if(!cleanup){assert.equal(this.#failed,false);assert.ok(now<this.#plan.cutoff,'No new work after cutoff');}
  if(operation==='create_database'){assert.equal(input.name,this.#plan.databaseName);}
  else if(operation==='seed_database'){
   this.#fresh();assert.equal(this.#approval.schema,true);assert.equal(input.databaseId,this.#db);assert.equal(input.sqlSHA256,this.#plan.seedSQLSHA256);
  }else if(operation==='delete_database'){
   this.#fresh();assert.equal(input.databaseId,this.#db);assert.ok(!this.#workerAttempted||this.#workerAbsent,'Worker must be verified absent before DB deletion');
  }else{
   this.#fresh();assert.equal(input.worker,this.#plan.worker);
   if(operation==='disable_route'||operation==='delete_worker')assert.equal(this.#workerAttempted,true);
   if(operation.startsWith('upload_')){
    assert.ok(this.#calls.has('seed_database')&&this.#seedVerified);const role=phases[operation];
    assert.equal(input.databaseId,this.#db);assert.equal(input.wrapperSHA256,this.#plan.wrapperSHA256[role]);assert.equal(input.moduleSetSHA256,this.#plan.moduleSetSHA256[role]);assert.equal(input.backingFiles,68);assert.equal(input.protectedOverlays,41);
   }
   if(operation==='upload_candidate')assert.ok(this.#calls.has('upload_floor'));
   if(operation==='deploy_candidate')assert.ok(this.#calls.has('upload_candidate'));
   if(operation==='serve_fixture')assert.ok(this.#calls.has('deploy_candidate'));
   if(operation==='deploy_floor'){assert.ok(this.#calls.has('serve_fixture'));assert.equal(this.#active,'candidate');}
   if(operation==='return_candidate'){assert.ok(this.#calls.has('deploy_floor'));assert.equal(this.#active,'rollback');}
  }
  if(operation in phases&&!operation.startsWith('upload_')){assert.equal(input.versionId,this.#versions[phases[operation]]);assert.ok(uuid(input.versionId));this.#expectedActive=phases[operation];}
  if(operation==='upload_floor')this.#expectedActive='rollback';
  if(operation==='serve_fixture')assert.equal(this.#active,'candidate');
  if(operation.startsWith('upload_'))this.#workerAttempted=true;
  this.#calls.add(operation);
  return Object.freeze({operation,worker:this.#plan.worker,databaseId:this.#db,databaseName:this.#plan.databaseName,mainMutation:false,cleanup});
 }
 observeCreatedDatabase({uuid:id,name}){
  assert.ok(this.#calls.has('create_database')&&!this.#db);assert.ok(uuid(id)&&!forbidden.has(id)&&!this.#databases.has(id));assert.equal(name,this.#plan.databaseName);this.#db=id;
 }
 observeDatabaseMetadata({uuid:id,name}){assert.equal(id,this.#db);assert.equal(name,this.#plan.databaseName);this.#dbVerified=true;}
 observeVersion({id,worker,role,moduleSetSHA256,wrapperSHA256,databaseId}){this.#fresh();assert.ok(['candidate','rollback'].includes(role));assert.ok(this.#calls.has(role==='candidate'?'upload_candidate':'upload_floor'));assert.ok(uuid(id)&&!Object.values(this.#versions).includes(id));assert.equal(worker,this.#plan.worker);assert.equal(databaseId,this.#db);assert.equal(moduleSetSHA256,moduleSetPins[role]);assert.equal(wrapperSHA256,this.#plan.wrapperSHA256[role]);assert.ok(!this.#versions[role]);this.#versions[role]=id;}
 observeActiveVersion(id){assert.ok(this.#expectedActive&&uuid(id));assert.equal(id,this.#versions[this.#expectedActive]);this.#active=this.#expectedActive;}
 observeSeedReady({databaseId,fictionalAccountIds,migrationCount,optionalTables}){this.#fresh();assert.ok(this.#calls.has('seed_database'));assert.equal(databaseId,this.#db);assert.deepEqual([...fictionalAccountIds].sort(),['preview-owner','r6-fictional-member']);assert.equal(migrationCount,11);assert.deepEqual(optionalTables,[]);this.#seedVerified=true;}
 stopAfterFailure(){this.#failed=true;}
 observeWorkerAbsent(names){assert.ok(this.#calls.has('delete_worker'));assert.ok(Array.isArray(names)&&!names.includes(this.#plan.worker));this.#workerAbsent=true;}
 closeAfterDatabaseAbsent(ids){assert.ok(this.#calls.has('delete_database'));assert.ok(Array.isArray(ids)&&!ids.includes(this.#db));this.#closed=true;}
 summary(){return {kind:'r6-logical-fixture-policy',operations:[...this.#calls],ownedDatabaseVerified:this.#dbVerified,workerAbsent:this.#workerAbsent,closed:this.#closed,stoppedAfterFailure:this.#failed,networkExecuted:false,mainMutations:0};}
}
