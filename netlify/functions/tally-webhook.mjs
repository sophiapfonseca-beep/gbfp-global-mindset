// POST /api/tally-webhook — receives Tally FORM_RESPONSE events.
import { handleWebhook } from '../lib/handlers.js';
import { blobsStore } from '../lib/store.js';
import { json } from '../lib/security.js';

export default async (req) => {
  try {
    return await handleWebhook(req, { store: blobsStore(), env: process.env });
  } catch (err) {
    console.error('[webhook] unexpected error', err);
    return json(500, { error: 'Internal error' }); // non-2xx → Tally retries
  }
};

export const config = { path: '/api/tally-webhook' };
