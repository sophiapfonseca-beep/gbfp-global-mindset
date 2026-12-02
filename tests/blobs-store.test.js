/**
 * Runs the real Netlify Blobs store implementation against the local Blobs
 * server shipped with @netlify/blobs (same HTTP API as production).
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BlobsServer } from '@netlify/blobs/server';
import { handleWebhook, handleGetResult, handleAdmin } from '../netlify/lib/handlers.js';
import { blobsStore } from '../netlify/lib/store.js';
import * as baseConfig from '../shared/assessment.config.js';
import { buildPayload, sign, newToken, silentLog, TEST_SECRET } from './fixtures.js';

const dir = await mkdtemp(join(tmpdir(), 'gm-blobs-'));
const server = new BlobsServer({ directory: dir, token: 'local-test-token' });
const { port } = await server.start();
const url = `http://localhost:${port}`;
process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(
  JSON.stringify({ edgeURL: url, uncachedEdgeURL: url, siteID: 'local-test-site', token: 'local-test-token' }),
).toString('base64');
after(async () => {
  await server.stop();
  await rm(dir, { recursive: true, force: true });
});

const c5 = { ...baseConfig, SCALE: { min: 1, max: 5 } };
const env = { TALLY_SIGNING_SECRET: TEST_SECRET, ADMIN_KEY: 'admin-key-for-tests-only-123456' };
const hook = (p) => {
  const body = JSON.stringify(p);
  return new Request('https://s/api/tally-webhook', { method: 'POST', headers: { 'tally-signature': sign(body) }, body });
};

test('Netlify Blobs store: full flow, idempotency, token reuse, admin', async () => {
  const store = blobsStore();
  const token = newToken();
  const p = buildPayload({ answers: { IC1: 5, IC2: 3, PC1: 4, SC1: 2 }, name: 'Test Blobs', token });

  assert.equal((await (await handleWebhook(hook(p), { store, env, log: silentLog, config: c5 })).json()).status, 'stored');
  assert.equal((await (await handleWebhook(hook(p), { store, env, log: silentLog, config: c5 })).json()).status, 'duplicate');

  const res = await (await handleGetResult(new Request(`https://s/api/result?t=${token}`), { store })).json();
  assert.equal(res.participantName, 'Test Blobs');
  assert.deepEqual(res.scores, { overall: 58.3, intellectual: 75, psychological: 75, social: 25 });

  // Same link used for a second submission → first result stays on the link.
  const p2 = buildPayload({ answers: { IC1: 1, PC1: 1, SC1: 1 }, token });
  assert.equal((await (await handleWebhook(hook(p2), { store, env, log: silentLog, config: c5 })).json()).status, 'stored_without_link');
  const again = await (await handleGetResult(new Request(`https://s/api/result?t=${token}`), { store })).json();
  assert.equal(again.scores.overall, 58.3);

  const auth = { authorization: `Bearer ${env.ADMIN_KEY}` };
  const list = await (
    await handleAdmin(new Request('https://s/api/admin', { method: 'POST', headers: auth, body: '{"action":"list"}' }), { store, env })
  ).json();
  assert.equal(list.rows.length, 2);

  const issued = await (
    await handleAdmin(
      new Request('https://s/api/admin', {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ action: 'issue-link', submissionId: p2.data.submissionId }),
      }),
      { store, env },
    )
  ).json();
  const viaNew = await (await handleGetResult(new Request(`https://s/api/result?t=${issued.token}`), { store })).json();
  assert.equal(viaNew.scores.overall, 0);

  const del = await (
    await handleAdmin(new Request('https://s/api/admin', { method: 'POST', headers: auth, body: '{"action":"delete-tests"}' }), { store, env })
  ).json();
  assert.equal(del.deleted, 2);
  assert.equal((await handleGetResult(new Request(`https://s/api/result?t=${token}`), { store })).status, 404);
});
