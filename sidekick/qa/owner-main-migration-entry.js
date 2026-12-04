// Schema installation stage retains the exact accepted guard for every HTTP
// request. Manual schedule only; never registers cron or activates passkeys.
import guard from './deploy/preview-guard-candidate.mjs';
import plan from './deploy/owner-migration-plan.json';
import {applyMainOwnerMigration} from './owner-main-migration.js';
const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const valid=env=>env.ACCOUNT_MODE==='multi'&&env.PREVIEW_OWNER_ID==='preview-owner'&&env.PLUS_BILLING_ENABLED==='false'&&env.PLUS_MERCHANT_READY==='false'&&!env.PHYSIOSIDEKICK_QA_ONLY;
export default {
 async fetch(request,env,ctx){if(new URL(request.url).origin!==origin||!valid(env))return new Response('Configuration review required.',{status:503});return guard.fetch(request,env,ctx);},
 async scheduled(event,env){if(!valid(env))throw Error('Main schema target refused');for(let i=0;i<2;i++){const state=await applyMainOwnerMigration(env.DB,plan);if(!state.changed)break;}}
};
