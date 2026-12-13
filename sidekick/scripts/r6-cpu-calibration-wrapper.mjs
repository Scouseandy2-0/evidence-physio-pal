// Offline generator for the separately approved two-request capability probe.
// No D1/app/provider/console calls. Does not enable telemetry or a route.
import {validateIsolatedScope} from './r6-isolated-contract.mjs';
export function calibrationWrapper(scope,phase){
 validateIsolatedScope(scope);if(!['candidate','rollback'].includes(phase))throw Error('CALIBRATION_PHASE_REQUIRED');
 return `const host=${JSON.stringify(scope.host)},cutoff=${scope.normalUntil},phase=${JSON.stringify(phase)};
const no=()=>new Response(null,{status:404,headers:{'cache-control':'no-store','x-robots-tag':'noindex, nofollow'}});
function same(a,b){if(!/^[A-Za-z0-9_-]{43}$/.test(a)||!/^[A-Za-z0-9_-]{43}$/.test(b))return false;let n=0;for(let i=0;i<43;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0;}
export default {async fetch(r,e){const u=new URL(r.url);if(u.origin!==host||u.pathname!=='/__qa/cpu-calibration'||u.search||r.method!=='GET'||r.headers.has('x-sidekick-qa')||Date.now()>=cutoff||!same(r.headers.get('x-sidekick-qa-token')??'',e.QA_RUN_TOKEN??''))return no();return new Response(null,{status:204,headers:{'cache-control':'no-store','x-robots-tag':'noindex, nofollow','x-sidekick-qa-phase':phase}});}};`;
}
