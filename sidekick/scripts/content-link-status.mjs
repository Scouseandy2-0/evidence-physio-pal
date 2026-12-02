// A successful transport response alone does not verify source content.
export function sourceLinkState(status, title = '') {
  if ([404, 410].includes(status)) return 'not_found';
  if ([401, 403, 429].includes(status)) return 'access_restricted';
  if (status === 203) return 'content_unverified';
  if (status >= 200 && status < 300) {
    return /access denied|just a moment|attention required|checking your browser|verify.{0,30}human|security check/i.test(title) ? 'blocked_page' : 'reachable';
  }
  return 'http_unverified';
}
