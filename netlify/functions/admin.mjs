// POST /api/admin — program-team tools (list/export, new links, delete test data).
import { handleAdmin } from '../lib/handlers.js';
import { blobsStore } from '../lib/store.js';
import { json } from '../lib/security.js';

export default async (req) => {
  try {
    return await handleAdmin(req, { store: blobsStore(), env: process.env });
  } catch (err) {
    console.error('[admin] unexpected error', err);
    return json(500, { error: 'Internal error' });
  }
};

export const config = {
  path: '/api/admin',
  // Slows down password guessing: at most 10 requests per minute per IP.
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
