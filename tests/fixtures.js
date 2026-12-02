/**
 * FICTITIOUS TEST DATA — used only by the automated tests.
 * Builds Tally-shaped FORM_RESPONSE payloads. Every payload sets the hidden
 * field test=1, so if one ever reached the database it would be flagged as test.
 */
import { createHmac, randomBytes } from 'node:crypto';
import { StoreConflict } from '../netlify/lib/store.js';

export const TEST_SECRET = 'test-signing-secret-not-for-production';

let n = 0;
export function buildPayload({ answers, name = 'Test Participant', token, test = '1', extraFields = [] }) {
  n += 1;
  const fields = [
    { key: 'question_name', label: 'Full name', type: 'INPUT_TEXT', value: name },
    { key: 'question_email', label: 'E-mail', type: 'INPUT_EMAIL', value: 'test@example.com' },
    ...Object.entries(answers).map(([code, value], i) => ({
      key: `question_${code}_${i}`,
      label: `${code}. Fictitious test statement ${i + 1}`,
      type: 'LINEAR_SCALE',
      value,
    })),
    { key: 'question_hidden_token', label: 'token', type: 'HIDDEN_FIELDS', value: token ?? null },
    { key: 'question_hidden_test', label: 'test', type: 'HIDDEN_FIELDS', value: test },
    ...extraFields,
  ];
  return {
    eventId: `evt_test_${n}`,
    eventType: 'FORM_RESPONSE',
    createdAt: '2026-12-01T12:00:00.000Z',
    data: {
      responseId: `resp_test_${n}`,
      submissionId: `sub_test_${n}_${randomBytes(3).toString('hex')}`,
      respondentId: `respondent_test_${n}`,
      formId: 'TESTFORM',
      formName: 'GM test form',
      createdAt: '2026-12-01T12:00:00.000Z',
      fields,
    },
  };
}

export function sign(raw, secret = TEST_SECRET) {
  return createHmac('sha256', secret).update(raw).digest('base64');
}

export function newToken() {
  return randomBytes(32).toString('base64url');
}

/** In-memory store with the same interface and constraints as the Netlify Blobs store (tests only). */
export function memoryStore() {
  const rows = [];
  return {
    rows,
    async findBySubmissionId(id) {
      return rows.find((r) => r.submission_id === id) ?? null;
    },
    async findByTokenHash(h) {
      return rows.find((r) => r.token_hash && r.token_hash === h) ?? null;
    },
    async insert(row) {
      if (rows.some((r) => r.submission_id === row.submission_id)) throw new StoreConflict('submission');
      if (row.token_hash && rows.some((r) => r.token_hash === row.token_hash)) throw new StoreConflict('token');
      rows.push({ ...row });
    },
    async setTokenHash(id, hash) {
      const row = rows.find((r) => r.submission_id === id);
      if (!row) return null;
      row.token_hash = hash;
      return row;
    },
    async listAll() {
      return rows.map((r) => ({ ...r }));
    },
    async deleteSubmission(id) {
      const i = rows.findIndex((r) => r.submission_id === id);
      if (i === -1) return false;
      rows.splice(i, 1);
      return true;
    },
  };
}

export const silentLog = { info() {}, warn() {}, error() {} };
