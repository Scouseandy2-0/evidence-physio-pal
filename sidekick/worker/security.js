// Self-hosted scripts and system fonts; external app fetches are limited to research fallback.
// The app is never framed by another origin and is served over HTTPS in production.
export const securityHeaders = {
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self' https://www.ebi.ac.uk; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  'strict-transport-security':'max-age=31536000',
  'x-frame-options':'DENY',
  'cross-origin-opener-policy':'same-origin',
  'cross-origin-resource-policy':'same-origin',
  'x-permitted-cross-domain-policies':'none',
  'permissions-policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), browsing-topics=()',
  'x-content-type-options':'nosniff',
  'referrer-policy':'strict-origin-when-cross-origin'
};
export function withSecurityHeaders(response) {
  const headers=new Headers(response.headers);
  for(const [key,value] of Object.entries(securityHeaders))headers.set(key,value);
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
