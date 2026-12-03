// Operational signals contain fixed categories and status only. Never serialize
// a Request, URL, exception, account identity, request body or response body.
export function serviceFailure(request, response) {
  if (response.status < 500) return null;
  const path = new URL(request.url).pathname;
  const service = path === '/api/workspace' ? 'workspace'
    : ['/api/research','/api/paper'].includes(path) ? 'publications'
    : path === '/api/account' || path.startsWith('/api/account/') || path.startsWith('/__preview/account/') ? 'accounts'
    : ['/api/privacy-requests','/api/privacy-admin'].includes(path) ? 'privacy'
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
