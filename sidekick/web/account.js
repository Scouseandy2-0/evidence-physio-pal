// Account-mode discovery and sign-in helpers for the app shell.
// In the ChatGPT Sites build this reports "single" and the existing sign-in
// links remain unchanged. The independent preview can opt into "multi".
let state = { mode: 'single', preview: false, account: null, session: null, expired: false, loaded: false };

export async function loadAccount() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch('/api/account', {
      credentials: 'same-origin',
      headers: { accept: 'application/json' },
      signal: controller.signal
    });
    if (response.ok) {
      const data = await response.json();
      state = {
        mode: data.mode === 'multi' ? 'multi' : 'single',
        preview: !!data.preview,
        account: data.account || null,
        session: data.session || null,
        expired: !!data.expired,
        loaded: true
      };
    } else {
      state = { ...state, loaded: true };
    }
  } catch {
    state = { ...state, loaded: true };
  } finally {
    clearTimeout(timer);
  }
  return state;
}

export function getAccount() {
  return state;
}

export function accountMode() {
  return state.mode;
}

export function accountSignInURL(next = '/') {
  if (state.mode === 'multi') return `/__preview/account/login?next=${encodeURIComponent(next)}`;
  return `/signin-with-chatgpt?return_to=${encodeURIComponent(next)}`;
}

export async function accountLogout() {
  const response = await fetch('/api/account/logout', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: '{}'
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Sign out could not be completed.');
  state = { ...state, account: null, session: null, expired: false };
  return state;
}
