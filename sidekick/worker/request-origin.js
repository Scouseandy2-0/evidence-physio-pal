// A same-origin Origin header, or explicit same-origin Fetch Metadata when
// Origin is absent, is required for session/account mutations. `none` alone
// describes user-initiated navigation and is not evidence for a form POST.
export function sameOrigin(request) {
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  if (site && !['same-origin', 'none'].includes(site)) return false;
  return origin !== null ? origin === new URL(request.url).origin : site === 'same-origin';
}
