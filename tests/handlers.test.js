import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleWebhook, handleGetResult } from '../netlify/lib/handlers.js';
import * as baseConfig from '../shared/assessment.config.js';
import { buildPayload, sign, newToken, memoryStore, silentLog, TEST_SECRET } from './fixtures.js';

const c5 = { ...baseConfig, SCALE: { min: 1, max: 5 } };
const env = { TALLY_SIGNING_SECRET: TEST_SECRET };

function post(payload, { signature, raw } = {}) {
  const body = raw ?? JSON.stringify(payload);
  const headers = { 'content-type': 'application/json' };
  const sig = signature === undefined ? sign(body) : signature;
  if (sig) headers['tally-signature'] = sig;
  return new Request('https://site.test/api/tally-webhook', { method: 'POST', headers, body });
}
const get = (t) => new Request(`https://site.test/api/result?t=${encodeURIComponent(t)}`);

test('webhook rejects missing / invalid signatures and missing configuration', async () => {
  const store = memoryStore();
  const p = buildPayload({ answers: { IC1: 3, PC1: 3, SC1: 3 }, token: newToken() });
  assert.equal((await handleWebhook(post(p, { signature: null }), { store, env, log: silentLog, config: c5 })).status, 401);
  assert.equal((await handleWebhook(post(p, { signature: sign('x') }), { store, env, log: silentLog, config: c5 })).status, 401);
  assert.equal(
    (await handleWebhook(post(p, { signature: sign(JSON.stringify(p), 'wrong-secret') }), { store, env, log: silentLog, config: c5 })).status,
    401,
  );
  assert.equal((await handleWebhook(post(p), { store, env: {}, log: silentLog, config: c5 })).status, 500);
  assert.equal((await handleWebhook(new Request('https://s/x'), { store, env, log: silentLog, config: c5 })).status, 405);
  assert.equal(store.rows.length, 0);
});

test('full flow: webhook stores result, link returns exactly that participant’s scores', async () => {
  const store = memoryStore();
  const tokenA = newToken();
  const tokenB = newToken();
  const pA = buildPayload({ answers: { IC1: 5, IC2: 4, PC1: 2, PC2: 3, SC1: 4 }, name: 'Test A', token: tokenA });
  const pB = buildPayload({ answers: { IC1: 1, PC1: 5, SC1: 3 }, name: 'Test B', token: tokenB });

  const resA = await handleWebhook(post(pA), { store, env, log: silentLog, config: c5 });
  assert.equal(resA.status, 200);
  assert.equal((await resA.json()).status, 'stored');
  assert.equal((await handleWebhook(post(pB), { store, env, log: silentLog, config: c5 })).status, 200);

  // The raw token is never stored.
  assert.ok(store.rows.every((r) => !JSON.stringify(r).includes(tokenA) && !JSON.stringify(r).includes(tokenB)));

  const a = await (await handleGetResult(get(tokenA), { store })).json();
  assert.equal(a.participantName, 'Test A');
  assert.deepEqual(a.scores, { overall: 66.7, intellectual: 87.5, psychological: 37.5, social: 75 });
  assert.equal(a.isTest, true);

  const b = await (await handleGetResult(get(tokenB), { store })).json();
  assert.equal(b.participantName, 'Test B');
  assert.deepEqual(b.scores, { overall: 50, intellectual: 0, psychological: 100, social: 50 });

  // Response never exposes e-mail, answers or ids.
  assert.equal(a.participantEmail, undefined);
  assert.equal(a.answers, undefined);
});

test('result endpoint does not leak other results via simple URL changes', async () => {
  const store = memoryStore();
  const token = newToken();
  await handleWebhook(post(buildPayload({ answers: { IC1: 3, PC1: 3, SC1: 3 }, token })), { store, env, log: silentLog, config: c5 });

  const flipped = token.slice(0, -1) + (token.endsWith('A') ? 'B' : 'A');
  assert.equal((await handleGetResult(get(flipped), { store })).status, 404);
  assert.equal((await handleGetResult(get('1'), { store })).status, 400);
  assert.equal((await handleGetResult(get(''), { store })).status, 400);
  assert.equal((await handleGetResult(new Request('https://s/api/result'), { store })).status, 400);
  assert.equal((await handleGetResult(get(token), { store })).status, 200);
});

test('duplicate deliveries are idempotent; a reused link keeps the first result', async () => {
  const store = memoryStore();
  const token = newToken();
  const p1 = buildPayload({ answers: { IC1: 5, PC1: 5, SC1: 5 }, token });
  await handleWebhook(post(p1), { store, env, log: silentLog, config: c5 });
  const again = await handleWebhook(post(p1), { store, env, log: silentLog, config: c5 });
  assert.equal((await again.json()).status, 'duplicate');
  assert.equal(store.rows.length, 1);

  const p2 = buildPayload({ answers: { IC1: 1, PC1: 1, SC1: 1 }, token });
  const r2 = await handleWebhook(post(p2), { store, env, log: silentLog, config: c5 });
  assert.equal((await r2.json()).status, 'stored_without_link');
  assert.equal(store.rows.length, 2);
  const shown = await (await handleGetResult(get(token), { store })).json();
  assert.equal(shown.scores.overall, 100);
});

test('submissions without a token are stored but not reachable; wrong form id and bad config are rejected', async () => {
  const store = memoryStore();
  const r = await handleWebhook(post(buildPayload({ answers: { IC1: 3, PC1: 3, SC1: 3 } })), { store, env, log: silentLog, config: c5 });
  assert.equal(r.status, 200);
  assert.equal(store.rows[0].token_hash, null);

  const wrongForm = await handleWebhook(post(buildPayload({ answers: { IC1: 3, PC1: 3, SC1: 3 }, token: newToken() })), { store, env: { ...env, TALLY_FORM_ID: 'OTHER' }, log: silentLog, config: c5 });
  assert.equal(wrongForm.status, 403);

  const unmapped = await handleWebhook(post(buildPayload({ answers: { IC1: 3 }, token: newToken() })), { store, env, log: silentLog, config: c5 });
  assert.equal(unmapped.status, 422);
  assert.match((await unmapped.json()).error, /Psychological Capital/);

  const notJson = await handleWebhook(post(null, { raw: 'not json' }), { store, env, log: silentLog, config: c5 });
  assert.equal(notJson.status, 400);
});
