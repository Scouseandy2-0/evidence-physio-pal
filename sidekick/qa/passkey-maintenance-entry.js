// Authentication-safe emergency rollback. No imports of legacy authentication,
// provider calls, schema changes, cookie clearing or writes. Never a release.
import {withSecurityHeaders} from '../worker/security.js';
export default {
 async fetch(){
  return withSecurityHeaders(new Response('PhysioSidekick is temporarily unavailable. Your saved work and sign-in credentials are retained. Please retry shortly.',{
    status:503,headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store, private','retry-after':'300','x-robots-tag':'noindex, nofollow','x-physiosidekick-release':'passkey-safe-maintenance-v1'}
  }));
 }
};
