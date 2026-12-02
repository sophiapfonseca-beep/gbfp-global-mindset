/**
 * Browser-side helpers. The private token is generated here, passed to Tally
 * as a hidden field, and later used to open the results page.
 * localStorage is only a convenience ("open my last result"); the results
 * themselves live in the database.
 */
const KEY = 'gm_last_token';

export function createToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function rememberToken(token) {
  try {
    localStorage.setItem(KEY, token);
  } catch {
    /* storage unavailable — non-essential */
  }
}

export function lastToken() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export const TALLY_FORM_URL = (import.meta.env.VITE_TALLY_FORM_URL || '').trim();

export function buildFormUrl(token, { test = false } = {}) {
  const url = new URL(TALLY_FORM_URL);
  url.searchParams.set('token', token);
  if (test) url.searchParams.set('test', '1');
  return url.toString();
}

export async function fetchResult(token, signal) {
  const res = await fetch(`/api/result?t=${encodeURIComponent(token)}`, {
    signal,
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (res.status === 404) return { status: 'pending' };
  if (res.status === 400) return { status: 'invalid' };
  if (res.status === 429) return { status: 'pending' };
  if (!res.ok) throw new Error(`Server responded ${res.status}`);
  return res.json();
}
