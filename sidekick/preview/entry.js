// Independent Cloudflare preview entry point.
//
// The production Sites build embeds every asset in the Worker. This preview
// uses Cloudflare's static-assets binding so the 10 MB anatomy models do not
// count against the Worker script limit. All requests still pass through the
// owner-only gate before the Worker or the asset store sees them.
import { withSecurityHeaders } from '../worker/security.js';
import { workspaceAPI } from '../worker/api.js';
import { privacyAPI } from '../worker/privacy.js';
import { membershipAPI, anatomyAccess, protectedAnatomyAssets } from '../worker/membership.js';
import { billingAPI } from '../worker/billing.js';
import { learningLibraryAPI } from '../worker/learning-library.js';
import { researchAPI } from '../worker/research.js';
import { paperAPI } from '../worker/paper.js';
import { handlePreviewRequest } from './auth.js';

const assetAliases = {
  '/apple-touch-icon.png': '/icon-180.png',
  '/apple-touch-icon-precomposed.png': '/icon-180.png',
  '/favicon.ico': '/icon.svg'
};

// Non-sensitive branding files needed by the browser before sign-in. Every
// application route, API and anatomy asset still passes through the gate.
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
  if (url.pathname.startsWith('/api/billing/')) return billingAPI(request, env);
  if (url.pathname.startsWith('/api/membership')) return membershipAPI(request, env);
  if (protectedAnatomyAssets.has(url.pathname)) {
    const denied = await anatomyAccess(request, env);
    if (denied) return denied;
  }
  if (url.pathname === '/api/paper') return paperAPI(request);
  if (url.pathname === '/api/research') return researchAPI(request);
  if (url.pathname.startsWith('/api/')) return workspaceAPI(request, env);
  if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405 });

  const assetUrl = new URL(request.url);
  assetUrl.pathname = assetAliases[assetUrl.pathname] || assetUrl.pathname;
  const asset = await env.ASSETS.fetch(new Request(assetUrl, request));
  const headers = new Headers(asset.headers);
  headers.set('cache-control', 'no-store, private');
  headers.set('vary', 'Cookie');
  return new Response(request.method === 'HEAD' ? null : asset.body, {
    status: asset.status,
    statusText: asset.statusText,
    headers
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (publicAssets.has(url.pathname) && ['GET', 'HEAD'].includes(request.method)) {
      return withSecurityHeaders(await app(request, env));
    }
    const response = await handlePreviewRequest(request, env, ctx, app);
    return withSecurityHeaders(response);
  }
};
