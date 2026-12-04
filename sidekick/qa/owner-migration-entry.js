import plan from './deploy/owner-migration-plan.json';
import {rehearseOwnerMigration} from './owner-migration-rehearsal.js';
const valid=env=>env.PHYSIOSIDEKICK_QA_ONLY==='disposable-signin-v1'&&env.ACCOUNT_MODE==='multi'&&env.PLUS_BILLING_ENABLED==='false'&&env.PLUS_MERCHANT_READY==='false'&&typeof env.QA_SECRET==='string'&&env.QA_SECRET.length>=43;
export default {
 async scheduled(event,env){
  if(!valid(env))throw Error('Disposable target refused');
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS owner_schema_rehearsal_receipts(revision TEXT PRIMARY KEY,report TEXT NOT NULL)').run();
  if(await env.DB.prepare("SELECT revision FROM owner_schema_rehearsal_receipts WHERE revision='owner-schema-r1'").first())return;
  const report=await rehearseOwnerMigration(env.DB,plan);
  await env.DB.prepare('INSERT INTO owner_schema_rehearsal_receipts VALUES(?,?)').bind(report.revision,JSON.stringify(report)).run();
 },
 async fetch(){return new Response('Disposable schema rehearsal only. No enrollment or sign-in is available here.',{status:503,headers:{'cache-control':'no-store','x-robots-tag':'noindex, nofollow'}});}
};
