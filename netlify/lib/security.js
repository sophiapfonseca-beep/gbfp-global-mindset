import { createHmac, createHash, timingSafeEqual } from 'node:crypto';

/** Access tokens are 32 random bytes encoded as base64url (43 chars). */
export const TOKEN_RE = /^[A-Za-z0-9_-]{32,64}$/;

export function isValidToken(token) {
  return typeof token === 'string' && TOKEN_RE.test(token);
}

/** Only the SHA-256 hash of a token is stored, never the token itself. */
export function hashToken(token) {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/**
 * Verifies the "tally-signature" header: base64(HMAC-SHA256(body, signingSecret)).
 * Tally signs JSON.stringify(payload); we check the raw body first and the
 * re-serialised payload as a fallback (they are identical in practice).
 */
export function verifyTallySignature(rawBody, signature, secret) {
  if (!secret || !signature) return false;
  const sign = (s) => createHmac('sha256', secret).update(s).digest('base64');
  if (safeEqual(sign(rawBody), signature)) return true;
  try {
    return safeEqual(sign(JSON.stringify(JSON.parse(rawBody))), signature);
  } catch {
    return false;
  }
}

export function json(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      ...extraHeaders,
    },
  });
}
