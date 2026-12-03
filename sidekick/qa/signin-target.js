// Guardrails for the separate sign-in QA deployment. No production config input.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
export function assertSigninTarget(config,name,root,{databaseRequired=true}={}){
  assert.match(name,/^physiosidekick-signin-qa-[a-f0-9]{12}$/);
  assert.equal(config.name,name);
  assert.equal(config.main,resolve(root,'qa/signin-entry.js'));
  assert.match(config.account_id,/^[a-f0-9]{32}$/);
  assert.equal(config.workers_dev,true);
  assert.equal(config.preview_urls,false);
  assert.equal(config.vars?.PHYSIOSIDEKICK_QA_ONLY,'disposable-signin-v1');
  assert.equal(config.vars?.ACCOUNT_MODE,'multi');
  assert.equal(config.vars?.PLUS_BILLING_ENABLED,'false');
  assert.equal(config.vars?.PLUS_MERCHANT_READY,'false');
  for(const field of ['routes','route','assets','env','services','dispatch_namespaces','durable_objects']) assert.equal(config[field],undefined,`${field} must not be configured`);
  if(databaseRequired){
    assert.equal(config.d1_databases?.length,1);
    const db=config.d1_databases[0];
    assert.equal(db.binding,'DB');
    assert.equal(db.database_name,`${name}-db`);
    assert.match(db.database_id,/^[a-f0-9-]{36}$/);
    assert.notEqual(db.database_id,'c8e0f027-6af8-420a-891d-5a6bd80b1fbd');
    assert.equal(db.migrations_dir,resolve(root,'drizzle'));
  }else assert.equal(config.d1_databases?.length||0,0);
}
