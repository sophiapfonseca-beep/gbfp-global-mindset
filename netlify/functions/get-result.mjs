// GET /api/result?t=<private token> — returns one participant's scores.
import { handleGetResult } from '../lib/handlers.js';
import { blobsStore } from '../lib/store.js';
import { json } from '../lib/security.js';

export default async (req) => {
  try {
    return await handleGetResult(req, { store: blobsStore() });
  } catch (err) {
    console.error('[result] unexpected error', err);
    return json(500, { error: 'Internal error' });
  }
};

export const config = {
  path: '/api/result',
  // Netlify code-based rate limiting: at most 60 requests per minute per IP.
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
