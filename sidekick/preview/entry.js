// Independent Cloudflare preview entry point.
//
// The production Sites build embeds every asset in the Worker. This preview
// uses Cloudflare's static-assets binding so the 10 MB anatomy models do not
// count against the Worker script limit. All requests still pass through the
// owner-only gate before the Worker or the asset store sees them.
import { withSecurityHeaders } from '../worker/security.js';
import { recordServiceFailure } from '../worker/operations.js';
import { workspaceAPI } from '../worker/api.js';
import { privacyAPI } from '../worker/privacy.js';
import { membershipAPI, protectedTrialLane, anatomyAccess, protectedAnatomyAssets } from '../worker/membership.js';
import { learningLibraryAPI } from '../worker/learning-library.js';
import { researchAPI } from '../worker/research.js';
import { paperAPI } from '../worker/paper.js';
import { handlePreviewRequest } from './auth.js';
import { accountMode, accountPages, accountRequired, accountsAPI, resolveAccount, withAccountHeaders } from '../worker/accounts.js';
import { passkeyRouter } from '../worker/passkeys.js';

// Build-time text overrides let a dashboard code deployment ship these small
// coupled changes atomically. All other assets retain the existing binding.
const embeddedAssets = typeof PHYSIOSIDEKICK_EMBEDDED_ASSETS === 'undefined' ? {} : PHYSIOSIDEKICK_EMBEDDED_ASSETS;
const releaseLabel = embeddedAssets['/help.js']?.body.match(/appRelease\s*=\s*'([^']+)'/)?.[1] || 'local-source';

const assetAliases = {
  '/apple-touch-icon.png': '/icon-180.png',
  '/apple-touch-icon-precomposed.png': '/icon-180.png',
  '/favicon.ico': '/icon.svg'
};

// Non-sensitive branding files needed by the browser before sign-in. Every
// application route, API and anatomy asset still passes through the gate.
// Native form POSTs may send Origin: null under no-referrer. These pages
// retain same-origin provenance for CSRF validation while sending no referrer
// to other origins. All other preview responses keep no-referrer.
const nativeFormPages = new Set([
  '/__preview/login', '/__preview/logout', '/__preview/account/login', '/__preview/account/register', '/__preview/account/recovery', '/__preview/account/recovery-setup', '/__preview/account/recovery-email'
]);

const publicAssets = new Set([
  '/manifest.webmanifest',
  '/icon.svg',
  '/icon-180.png',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/apple-touch-icon-precomposed.png',
  '/favicon.ico'
]);

async function app(request, env) {
  const url = new URL(request.url);
  if (['/api/privacy-requests', '/api/privacy-admin'].includes(url.pathname)) return privacyAPI(request, env);
  if (url.pathname.startsWith('/api/learning/')) return learningLibraryAPI(request, env);
  // The owner-only preview must never contact Stripe, even if billing
  // credentials or readiness flags are accidentally added to this Worker.
  if (url.pathname.startsWith('/api/billing/')) {
    return new Response(JSON.stringify({error:'Billing is disabled in this private preview.'}), {
      status:503, headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store, private'}
    });
  }
  if (url.pathname.startsWith('/api/membership')) return membershipAPI(request, env);
  if (protectedAnatomyAssets.has(url.pathname)) {
    const denied = await anatomyAccess(request, env);
    if (denied) return denied;
  }
  if (url.pathname === '/api/paper') return paperAPI(request, env);
  if (url.pathname === '/api/research') return researchAPI(request, env);
  if (url.pathname.startsWith('/api/')) return workspaceAPI(request, env);
  if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405 });

  const assetUrl = new URL(request.url);
  assetUrl.pathname = assetAliases[assetUrl.pathname] || assetUrl.pathname;
  const embedded = embeddedAssets[assetUrl.pathname];
  const asset = embedded
    ? new Response(request.method === 'HEAD' ? null : embedded.body, {headers:{'content-type':embedded.type}})
    : await env.ASSETS.fetch(new Request(assetUrl, request));
  const headers = new Headers(asset.headers);
  headers.set('cache-control', 'no-store, private');
  headers.set('vary', 'Cookie');
  return new Response(request.method === 'HEAD' ? null : asset.body, {
    status: asset.status,
    statusText: asset.statusText,
    headers
  });
}

async function gatedApp(request, env, ctx) {
  const url = new URL(request.url);
  const passkeyResponse = await passkeyRouter(request, env);
  if (passkeyResponse) return passkeyResponse;
  if (url.pathname === '/api/account' || url.pathname.startsWith('/api/account/')) return accountsAPI(request, env);
  if (url.pathname.startsWith('/__preview/account/')) return accountPages(request, env, ctx);
  if (!accountMode(env)) return app(request, env);
  const resolved = await resolveAccount(request, env);
  if (!resolved.account) return accountRequired(request, resolved);
  return app(withAccountHeaders(request, resolved.account), env, ctx);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (publicAssets.has(url.pathname) && ['GET', 'HEAD'].includes(request.method)) {
      const response = withSecurityHeaders(await app(request, env));
      response.headers.set('referrer-policy', 'no-referrer');
      response.headers.set('x-robots-tag', 'noindex, nofollow');
      response.headers.set('x-physiosidekick-release', releaseLabel);
      return response;
    }
    // Force membership readiness off independently of dashboard configuration.
    const previewEnv = Object.create(env);
    Object.defineProperties(previewEnv, {
      [protectedTrialLane]: {value:true},
      PLUS_BILLING_ENABLED: {value:'false', enumerable:true},
      PLUS_MERCHANT_READY: {value:'false', enumerable:true},
      STRIPE_MODE: {value:'', enumerable:true}
    });
    const response = withSecurityHeaders(recordServiceFailure(request, await handlePreviewRequest(request, previewEnv, ctx, gatedApp, { injectIdentity: !accountMode(previewEnv) })));
    response.headers.set('referrer-policy', nativeFormPages.has(url.pathname) ? 'same-origin' : 'no-referrer');
    response.headers.set('x-robots-tag', 'noindex, nofollow');
    response.headers.set('x-physiosidekick-release', releaseLabel);
    return response;
  }
};
