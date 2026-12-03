// Request quotas shared by search and original-abstract retrieval. Identity headers
// must come from the trusted platform/preview account adapter, never a public client.
export const PUBLICATION_MINUTE_LIMIT = 30;
export const PUBLICATION_DAY_LIMIT = 300;
const MINUTE = 60000, DAY = 86400000;
export async function publicationSubject(owner) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`physiosidekick-publications:v1:${owner}`));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}
function denied(status, retryAfter) {
  // Fixed reason/status only. No subject, email, query, IP or credential.
  console.warn('publication_budget', JSON.stringify({status}));
  return Response.json({code: status === 429 ? 'PUBLICATION_LIMIT_REACHED' : 'PUBLICATION_LIMIT_UNAVAILABLE', error: status === 429
    ? 'Your research request limit has been reached. Search and abstract requests share this limit. Retry later; your saved work and exports remain available.'
    : 'Research request limits could not be verified. Retry shortly; your saved work and exports remain available.'},
  {status, headers:{'cache-control':'no-store, private', 'x-content-type-options':'nosniff', ...(retryAfter ? {'retry-after': String(retryAfter)} : {})}});
}
export async function publicationBudget(request, env = {}, now = Date.now()) {
  const owner = request.headers.get('oai-authenticated-user-id');
  // The separate anonymous access budget remains in publication-access.js.
  if (!owner || !request.headers.get('oai-authenticated-user-email')) return null;
  try {
    if (!Number.isSafeInteger(now) || now < 0 || !env.DB?.prepare) throw new Error('Storage unavailable');
    const key = await publicationSubject(owner);
    // Bounded, indexed housekeeping. This is opportunistic retention, not a TTL.
    await env.DB.prepare('DELETE FROM publication_budgets WHERE subject_hash IN (SELECT subject_hash FROM publication_budgets WHERE updated_at < ? LIMIT 100)').bind(now - 2 * DAY).run();
    // One conditional write reserves BOTH windows. Concurrent requests/isolate
    // restarts/query changes/alternate endpoints cannot reset the same subject.
    const row = await env.DB.prepare(`INSERT INTO publication_budgets
      (subject_hash, minute_started_at, minute_requests, day_started_at, day_requests, updated_at)
      VALUES (?, ?, 1, ?, 1, ?)
      ON CONFLICT(subject_hash) DO UPDATE SET
        minute_requests = CASE WHEN minute_started_at <= excluded.minute_started_at - ${MINUTE} THEN 1 ELSE minute_requests + 1 END,
        minute_started_at = CASE WHEN minute_started_at <= excluded.minute_started_at - ${MINUTE} THEN excluded.minute_started_at ELSE minute_started_at END,
        day_requests = CASE WHEN day_started_at <= excluded.day_started_at - ${DAY} THEN 1 ELSE day_requests + 1 END,
        day_started_at = CASE WHEN day_started_at <= excluded.day_started_at - ${DAY} THEN excluded.day_started_at ELSE day_started_at END,
        updated_at = excluded.updated_at
      WHERE (minute_started_at <= excluded.minute_started_at - ${MINUTE} OR minute_requests < ${PUBLICATION_MINUTE_LIMIT})
        AND (day_started_at <= excluded.day_started_at - ${DAY} OR day_requests < ${PUBLICATION_DAY_LIMIT})
      RETURNING minute_requests, day_requests`).bind(key, now, now, now).first();
    if (row) {
      if (!Number.isInteger(row.minute_requests) || row.minute_requests < 1 || row.minute_requests > PUBLICATION_MINUTE_LIMIT
        || !Number.isInteger(row.day_requests) || row.day_requests < 1 || row.day_requests > PUBLICATION_DAY_LIMIT) throw new Error('Invalid counter');
      return null;
    }
    // This read only selects a helpful Retry-After; admission is the write above.
    const current = await env.DB.prepare('SELECT minute_started_at, minute_requests, day_started_at, day_requests FROM publication_budgets WHERE subject_hash = ?').bind(key).first();
    if (!current) throw new Error('Missing counter');
    const reset = Math.max(now + 1000,
      current.minute_requests >= PUBLICATION_MINUTE_LIMIT ? current.minute_started_at + MINUTE : now,
      current.day_requests >= PUBLICATION_DAY_LIMIT ? current.day_started_at + DAY : now);
    return denied(429, Math.ceil((reset - now) / 1000));
  } catch {
    return denied(503);
  }
}
