/**
 * Request handlers, written against an injectable `store` so that the exact
 * same code runs in production (Netlify Blobs) and in the automated tests.
 */
import { scoreSubmission, ScoringError } from '../../shared/scoring.js';
import { randomBytes, createHash } from 'node:crypto';
import { verifyTallySignature, hashToken, isValidToken, json, safeEqual } from './security.js';
import { StoreConflict } from './store.js';

const MAX_BODY_BYTES = 512 * 1024;

export async function handleWebhook(req, { store, env, log = console, config }) {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' }, { Allow: 'POST' });

  const secret = env.TALLY_SIGNING_SECRET;
  if (!secret) {
    log.error('[webhook] TALLY_SIGNING_SECRET is not configured — refusing all submissions');
    return json(500, { error: 'Webhook not configured' });
  }

  const raw = await req.text();
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) return json(413, { error: 'Payload too large' });

  const signature = req.headers.get('tally-signature');
  if (!verifyTallySignature(raw, signature, secret)) {
    log.error(
      signature
        ? '[webhook] rejected: tally-signature does not match — the Signing secret in Tally differs from TALLY_SIGNING_SECRET'
        : '[webhook] rejected: no tally-signature header — turn on "Signing secret" in the Tally webhook settings',
    );
    log.error(`[webhook] diagnostics: ${diagnostics(raw, secret, signature)}`);
    return json(401, { error: 'Invalid signature' });
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json(400, { error: 'Body is not valid JSON' });
  }

  const expectedForm = env.TALLY_FORM_ID?.trim();
  if (expectedForm && payload?.data?.formId !== expectedForm) {
    log.warn(`[webhook] rejected: formId ${payload?.data?.formId} does not match TALLY_FORM_ID`);
    return json(403, { error: 'Unexpected form' });
  }

  let result;
  try {
    result = scoreSubmission(payload, config);
  } catch (err) {
    if (err instanceof ScoringError) {
      log.error(`[webhook] scoring error: ${err.message}`);
      // 422 → Tally will retry later, so the response is not lost once the config is fixed.
      return json(422, { error: err.message, details: err.details ?? null });
    }
    throw err;
  }

  if (await store.findBySubmissionId(result.submissionId)) {
    return json(200, { status: 'duplicate', submissionId: result.submissionId });
  }

  let tokenHash = null;
  if (isValidToken(result.token)) {
    tokenHash = hashToken(result.token);
  } else {
    log.warn(
      `[webhook] submission ${result.submissionId} has no valid access token (form opened outside the site?). ` +
        'Stored; create a link for it on the /admin page.',
    );
  }

  const row = {
    token_hash: tokenHash,
    submission_id: result.submissionId,
    respondent_id: result.respondentId,
    form_id: result.formId,
    participant_name: result.participantName || null,
    participant_email: result.participantEmail || null,
    submitted_at: result.submittedAt,
    overall: result.scores.overall,
    intellectual: result.scores.intellectual,
    psychological: result.scores.psychological,
    social: result.scores.social,
    item_counts: result.itemCounts,
    answers: result.items,
    is_test: result.isTest,
    scoring_version: result.scoringVersion,
  };

  try {
    await store.insert(row);
  } catch (err) {
    if (err instanceof StoreConflict && err.kind === 'submission') {
      return json(200, { status: 'duplicate', submissionId: result.submissionId });
    }
    if (err instanceof StoreConflict && err.kind === 'token') {
      // The same link was used for a second submission. Keep the first result on
      // the link; store this one without a link (recoverable on the /admin page).
      log.warn(`[webhook] token already used; storing ${result.submissionId} without a link`);
      await store.insert({ ...row, token_hash: null });
      return json(200, { status: 'stored_without_link', submissionId: result.submissionId });
    }
    throw err;
  }

  log.info(`[webhook] stored ${result.submissionId}${result.isTest ? ' (TEST)' : ''}`);
  return json(200, { status: 'stored', submissionId: result.submissionId });
}

export async function handleGetResult(req, { store }) {
  if (req.method !== 'GET') return json(405, { error: 'Method not allowed' }, { Allow: 'GET' });

  const token = new URL(req.url).searchParams.get('t');
  if (!isValidToken(token)) return json(400, { error: 'Invalid or missing access token' });

  const row = await store.findByTokenHash(hashToken(token));
  if (!row) return json(404, { status: 'pending' });

  return json(200, {
    status: 'ready',
    participantName: row.participant_name || '',
    submittedAt: row.submitted_at,
    isTest: Boolean(row.is_test),
    scoringVersion: row.scoring_version,
    itemCounts: row.item_counts,
    scores: {
      overall: Number(row.overall),
      intellectual: Number(row.intellectual),
      psychological: Number(row.psychological),
      social: Number(row.social),
    },
  });
}

/**
 * Program-team administration (used by the /admin page).
 * Protected by the ADMIN_KEY environment variable, sent as "Authorization: Bearer <key>".
 * Actions: list | issue-link | delete-tests
 */
export async function handleAdmin(req, { store, env }) {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' }, { Allow: 'POST' });

  const adminKey = env.ADMIN_KEY || '';
  if (adminKey.length < 20) {
    return json(503, { error: 'Admin access is disabled. Set ADMIN_KEY (20+ characters) in Netlify.' });
  }
  const auth = req.headers.get('authorization') || '';
  const given = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!safeEqual(hashToken(given), hashToken(adminKey))) return json(401, { error: 'Invalid admin key' });

  let body;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'Body must be JSON' });
  }

  switch (body?.action) {
    case 'list': {
      const rows = (await store.listAll())
        .map((r) => ({
          submissionId: r.submission_id,
          name: r.participant_name || '',
          email: r.participant_email || '',
          submittedAt: r.submitted_at,
          overall: r.overall,
          intellectual: r.intellectual,
          psychological: r.psychological,
          social: r.social,
          isTest: Boolean(r.is_test),
          hasLink: Boolean(r.token_hash),
          scoringVersion: r.scoring_version,
        }))
        .sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)));
      return json(200, { rows });
    }
    case 'issue-link': {
      const id = typeof body.submissionId === 'string' ? body.submissionId.trim() : '';
      if (!id || id.length > 200) return json(400, { error: 'submissionId is required' });
      const token = randomBytes(32).toString('base64url');
      const row = await store.setTokenHash(id, hashToken(token));
      if (!row) return json(404, { error: 'Submission not found' });
      return json(200, { token });
    }
    case 'delete-tests': {
      const tests = (await store.listAll()).filter((r) => r.is_test);
      for (const r of tests) await store.deleteSubmission(r.submission_id);
      return json(200, { deleted: tests.length });
    }
    default:
      return json(400, { error: 'Unknown action' });
  }
}

/** Non-sensitive troubleshooting summary: never logs answers, names or secrets. */
function diagnostics(raw, secret, signature) {
  const fp = createHash('sha256').update(secret).digest('hex').slice(0, 8);
  const parts = [`secretFingerprint=${fp}`, `secretLength=${secret.length}`, `signatureHeader=${signature ? 'present' : 'absent'}`];
  try {
    const fields = JSON.parse(raw)?.data?.fields ?? [];
    const hidden = fields.filter((f) => f.type === 'HIDDEN_FIELDS');
    parts.push(`hiddenFields=[${hidden.map((f) => `${f.label}:${f.value ? 'filled' : 'empty'}`).join(', ')}]`);
    parts.push(`fieldTypes=[${fields.map((f) => f.type).join(',')}]`);
  } catch {
    parts.push('body=not-json');
  }
  return parts.join(' ');
}
