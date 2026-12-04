// Existing preview session verification, isolated from password/account code.
const SESSION_TTL_MS=12*60*60*1000,COOKIE_NAME='__Host-psk_preview',encoder=new TextEncoder();
function fromBase64url(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4);
  try {
    return Uint8Array.from(atob(padded), character => character.charCodeAt(0));
  } catch {
    return null;
  }
}

async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function verifySession(secret, value, now = Date.now(), ttl = SESSION_TTL_MS) {
  if (typeof secret !== 'string' || secret.length < 32 || typeof value !== 'string') return false;
  const dot = value.indexOf('.');
  if (dot < 1 || dot === value.length - 1) return false;
  const payload = value.slice(0, dot), signature = value.slice(dot + 1);
  if (!/^\d+$/.test(payload)) return false;
  const expires = Number(payload);
  if (!Number.isSafeInteger(expires) || expires <= now || expires > now + ttl + 60_000) return false;
  const decoded = fromBase64url(signature);
  if (!decoded || decoded.length !== 32) return false;
  return crypto.subtle.verify('HMAC', await hmacKey(secret), decoded, encoder.encode(payload));
}

export function readCookie(request) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const trimmed = part.trim();
    const equals = trimmed.indexOf('=');
    if (equals > 0 && trimmed.slice(0, equals) === COOKIE_NAME) return trimmed.slice(equals + 1);
  }
  return null;
}
