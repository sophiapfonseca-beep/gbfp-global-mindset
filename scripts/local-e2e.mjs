#!/usr/bin/env node
/**
 * LOCAL END-TO-END TEST HARNESS (development only — not used in production).
 *
 * Serves the built site (dist/) plus the real webhook/result/admin handlers over
 * HTTP, backed by the real Netlify Blobs store running against the local Blobs
 * server shipped with @netlify/blobs, then sends signed, FICTITIOUS Tally payloads
 * (flagged test=1) to the webhook exactly as Tally would, and verifies the
 * result endpoint and page links.
 *
 *   npm run build && npm run e2e            # run checks and exit
 *   npm run build && npm run e2e -- --serve # keep serving for manual review
 */
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { BlobsServer } from '@netlify/blobs/server';
import { handleWebhook, handleGetResult, handleAdmin } from '../netlify/lib/handlers.js';
import { blobsStore } from '../netlify/lib/store.js';
import { sign, newToken, TEST_SECRET } from '../tests/fixtures.js';
import { gbfpPayload } from '../tests/gbfp-form.js';

const blobsServer = new BlobsServer({ directory: await mkdtemp(join(tmpdir(), 'gm-e2e-')), token: 'local' });
const { port: blobsPort } = await blobsServer.start();
const blobsUrl = `http://localhost:${blobsPort}`;
process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(
  JSON.stringify({ edgeURL: blobsUrl, uncachedEdgeURL: blobsUrl, siteID: 'local-e2e', token: 'local' }),
).toString('base64');

const PORT = Number(process.env.PORT || 8899);
const DIST = new URL('../dist/', import.meta.url).pathname;
const store = blobsStore();
const env = { TALLY_SIGNING_SECRET: TEST_SECRET, ADMIN_KEY: process.env.ADMIN_KEY || 'local-e2e-admin-key-000000' };
const quietLog = { info: (m) => console.log('   ', m), warn: (m) => console.log('   ', m), error: (m) => console.log('   ', m) };
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };

async function toRequest(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  return new Request(`http://localhost:${PORT}${req.url}`, {
    method: req.method,
    headers: req.headers,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
  });
}

async function send(res, response) {
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

const server = http.createServer(async (req, res) => {
  try {
    const path = req.url.split('?')[0];
    if (path === '/api/tally-webhook') return send(res, await handleWebhook(await toRequest(req), { store, env, log: quietLog }));
    if (path === '/api/result') return send(res, await handleGetResult(await toRequest(req), { store }));
    if (path === '/api/admin') return send(res, await handleAdmin(await toRequest(req), { store, env }));
    let file = normalize(join(DIST, decodeURIComponent(path)));
    if (!file.startsWith(DIST)) file = join(DIST, 'index.html');
    try {
      if (!(await stat(file)).isFile()) throw new Error();
    } catch {
      file = join(DIST, 'index.html');
    }
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  } catch (err) {
    res.writeHead(500);
    res.end(String(err));
  }
});

await new Promise((r) => server.listen(PORT, r));
const base = `http://localhost:${PORT}`;
console.log(`Serving ${DIST} + functions on ${base}\n`);

// ---- Fictitious test participants ------------------------------------------
const participants = [
  { name: 'TEST – Participant A', answers: { intellectual: [4, 4, 3], psychological: [2, 2, 3], social: [3, 4, 3] } },
  { name: 'TEST – Participant B', answers: { intellectual: [2, 1, 2], psychological: [4, 4, 4], social: [3, 4, 4] } },
  { name: 'TEST – Participant C', answers: { intellectual: [2, 2, 1], psychological: [1, 1, 2], social: [2, 2, 3] } },
];

let failures = 0;
const check = (ok, msg) => {
  console.log(`  ${ok ? '✔' : '✘'} ${msg}`);
  if (!ok) failures++;
};

const links = [];
for (const p of participants) {
  const token = newToken();
  const payload = gbfpPayload({ answers: p.answers, name: p.name, token });
  const body = JSON.stringify(payload);

  // 1. Result requested BEFORE the webhook arrives → pending (the page will poll)
  const early = await fetch(`${base}/api/result?t=${token}`);
  check(early.status === 404, `${p.name}: result pending before webhook (404)`);

  // 2. Webhook delivery, signed like Tally
  const hook = await fetch(`${base}/api/tally-webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'tally-signature': sign(body) },
    body,
  });
  check(hook.status === 200, `${p.name}: webhook accepted (${hook.status})`);

  // 3. Result available through the private link
  const r = await (await fetch(`${base}/api/result?t=${token}`)).json();
  check(r.participantName === p.name && r.isTest === true, `${p.name}: link returns the right participant, flagged TEST`);
  console.log(`     scores →`, r.scores);
  links.push({ name: p.name, url: `${base}/result?t=${token}`, scores: r.scores });
}

const forged = await fetch(`${base}/api/tally-webhook`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'tally-signature': 'forged' },
  body: JSON.stringify(gbfpPayload({ answers: { intellectual: [4, 4, 4], psychological: [4, 4, 4], social: [4, 4, 4] }, token: newToken() })),
});
check(forged.status === 401, 'forged webhook rejected (401)');
check((await fetch(`${base}/api/result?t=${'A'.repeat(43)}`)).status === 404, 'guessed token returns nothing (404)');
check((await fetch(`${base}/api/result`)).status === 400, 'missing token rejected (400)');
check(!(await (await fetch(`${base}/api/result?t=x`)).text()).includes('TEST –'), 'no listing / leakage of other results');
const noKey = await fetch(`${base}/api/admin`, { method: 'POST', body: '{"action":"list"}' });
check(noKey.status === 401, 'admin without key rejected (401)');
const listed = await fetch(`${base}/api/admin`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${env.ADMIN_KEY}` },
  body: '{"action":"list"}',
});
check(listed.status === 200 && (await listed.json()).rows.length === participants.length, 'admin with key lists all stored results');

console.log(`\n${failures ? `${failures} check(s) FAILED` : 'All end-to-end checks passed'}.\n`);
console.log('Result pages:');
for (const l of links) console.log(`  ${l.name}: ${l.url}`);

if (process.argv.includes('--serve')) {
  console.log('\nServing until interrupted (Ctrl+C)…');
  if (process.env.E2E_LINKS_FILE) {
    const { writeFile } = await import('node:fs/promises');
    await writeFile(process.env.E2E_LINKS_FILE, JSON.stringify(links, null, 2));
  }
} else {
  server.close();
  await blobsServer.stop();
  process.exit(failures ? 1 : 0);
}
