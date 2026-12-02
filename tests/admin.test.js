import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleWebhook, handleGetResult, handleAdmin } from '../netlify/lib/handlers.js';
import * as baseConfig from '../shared/assessment.config.js';
import { buildPayload, sign, newToken, memoryStore, silentLog, TEST_SECRET } from './fixtures.js';

const ADMIN_KEY = 'admin-key-for-tests-only-123456';
const c5 = { ...baseConfig, SCALE: { min: 1, max: 5 } };
const env = { TALLY_SIGNING_SECRET: TEST_SECRET, ADMIN_KEY };

const admin = (body, key = ADMIN_KEY) =>
  new Request('https://s/api/admin', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(key !== null ? { authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify(body),
  });
const hook = (p) => {
  const body = JSON.stringify(p);
  return new Request('https://s/api/tally-webhook', { method: 'POST', headers: { 'tally-signature': sign(body) }, body });
};

test('admin requires a configured and correct key', async () => {
  const store = memoryStore();
  assert.equal((await handleAdmin(admin({ action: 'list' }), { store, env: {} })).status, 503);
  assert.equal((await handleAdmin(admin({ action: 'list' }, 'wrong'), { store, env })).status, 401);
  assert.equal((await handleAdmin(admin({ action: 'list' }, null), { store, env })).status, 401);
  assert.equal((await handleAdmin(admin({ action: 'list' }), { store, env })).status, 200);
});

test('admin lists results, issues a new link (old one revoked) and deletes test data', async () => {
  const store = memoryStore();
  const token = newToken();
  const p = buildPayload({ answers: { IC1: 4, PC1: 4, SC1: 4 }, name: 'Test Admin', token });
  await handleWebhook(hook(p), { store, env, log: silentLog, config: c5 });
  await handleWebhook(hook(buildPayload({ answers: { IC1: 2, PC1: 2, SC1: 2 }, test: null })), { store, env, log: silentLog, config: c5 });

  const { rows } = await (await handleAdmin(admin({ action: 'list' }), { store, env })).json();
  assert.equal(rows.length, 2);
  const r = rows.find((x) => x.name === 'Test Admin');
  assert.equal(r.overall, 75);
  assert.equal(r.isTest, true);
  assert.equal(rows.find((x) => x.name !== 'Test Admin').hasLink, false);
  assert.ok(!JSON.stringify(rows).includes(token));

  const issued = await (await handleAdmin(admin({ action: 'issue-link', submissionId: r.submissionId }), { store, env })).json();
  assert.equal((await handleGetResult(new Request(`https://s/api/result?t=${issued.token}`), { store })).status, 200);
  assert.equal((await handleGetResult(new Request(`https://s/api/result?t=${token}`), { store })).status, 404);

  const del = await (await handleAdmin(admin({ action: 'delete-tests' }), { store, env })).json();
  assert.equal(del.deleted, 1);
  assert.equal(store.rows.length, 1);
  assert.equal(store.rows[0].is_test, false);
});
