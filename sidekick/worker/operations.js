import {studentUnits} from '../web/student-units.js';
import {learningPacks} from '../web/learning-packs.js';

// Operational signals contain fixed categories and status only. Never serialize
// a Request, URL, exception, account identity, request body or response body.
// Keep paths explicit: a missing DB can return 503 before routing unknown
// account URLs, which otherwise lets typos/scans masquerade as incidents.
const accountRoutes=new Set([
  '/api/account','/api/account/login','/api/account/logout','/api/account/register',
  '/api/account/export','/api/account/password','/api/account/delete',
  '/api/account/accounts','/api/account/invites','/api/account/invites/revoke',
  '/api/account/admin/disable','/api/account/admin/delete',
  '/__preview/account/login','/__preview/account/logout','/__preview/account/register',
  '/__preview/account/recovery','/__preview/account/recovery-setup','/__preview/account/recovery-email',
  '/__preview/passkeys','/__preview/passkeys.js',
  ...['','/bootstrap','/assist','/register/options','/register/finish','/auth/options','/auth/finish',
    '/recovery-code','/activate','/remove','/close','/recover','/invite/options','/invite/finish']
    .map(suffix=>'/api/account/passkeys'+suffix)
]);

const learningRoutes=new Set([
  ...studentUnits.map(({id})=>'/api/learning/unit/'+id),
  ...learningPacks.map(({id})=>'/api/learning/pack/'+id)
]);

export function serviceFailure(request, response) {
  if (response.status < 500) return null;
  const path = new URL(request.url).pathname;
  const service = path === '/api/workspace' ? 'workspace'
    : ['/api/research','/api/paper'].includes(path) ? 'publications'
    : accountRoutes.has(path) ? 'accounts'
    : ['/api/privacy-requests','/api/privacy-admin'].includes(path) ? 'privacy'
    : ['/api/membership','/api/membership/trial'].includes(path) ? 'membership'
    : request.method === 'GET' && learningRoutes.has(path) ? 'learning'
    : path === '/__preview/login' ? 'preview_gate' : null;
  // Disabled preview billing, arbitrary asset misses and user input failures are
  // deliberately outside this signal; they must not trigger outage alerts.
  return service ? {service, status:response.status} : null;
}
export function recordServiceFailure(request, response) {
  const signal = serviceFailure(request, response);
  if (signal) console.warn('service_unavailable', JSON.stringify(signal));
  return response;
}
