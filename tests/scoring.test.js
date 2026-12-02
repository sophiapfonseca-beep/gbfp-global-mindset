import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as baseConfig from '../shared/assessment.config.js';
import { scoreSubmission, ScoringError } from '../shared/scoring.js';
import { interpret } from '../shared/interpretation.js';
import { buildPayload, newToken } from './fixtures.js';

// These generic tests use an example 1–5 scale; the real GBFP form is tested in gbfp-form.test.js.
const c5 = { ...baseConfig, SCALE: { min: 1, max: 5 } };

test('maximum answers give 100 everywhere, minimum answers give 0', () => {
  const hi = scoreSubmission(buildPayload({ answers: { IC1: 5, IC2: 5, PC1: 5, SC1: 5 } }), c5);
  assert.deepEqual(hi.scores, { overall: 100, intellectual: 100, psychological: 100, social: 100 });
  const lo = scoreSubmission(buildPayload({ answers: { IC1: 1, PC1: 1, SC1: 1 } }), c5);
  assert.deepEqual(lo.scores, { overall: 0, intellectual: 0, psychological: 0, social: 0 });
});

test('items are associated with the right dimension and normalised to 0–100 (scale 1–5)', () => {
  // IC: 5,4,3 → 100,75,50 → 75 | PC: 2,4 → 25,75 → 50 | SC: 1,3,5,5 → 0,50,100,100 → 62.5
  const r = scoreSubmission(buildPayload({ answers: { IC1: 5, IC2: 4, IC3: 3, PC1: 2, PC2: 4, SC1: 1, SC2: 3, SC3: 5, SC4: 5 } }), c5);
  assert.equal(r.scores.intellectual, 75);
  assert.equal(r.scores.psychological, 50);
  assert.equal(r.scores.social, 62.5);
  assert.equal(r.scores.overall, 62.5); // (75 + 50 + 62.5) / 3
  assert.deepEqual(r.itemCounts, { intellectual: 3, psychological: 2, social: 4 });
});

test('reverse-scored items ("R" suffix) are inverted', () => {
  // PC1=5 → 100 ; PC2R=2 → 25 reversed → 75 ; mean 87.5
  const r = scoreSubmission(buildPayload({ answers: { IC1: 3, PC1: 5, PC2R: 2, SC1: 3 } }), c5);
  assert.equal(r.scores.psychological, 87.5);
  assert.equal(r.items.find((i) => i.code === 'PC2R').reverse, true);
});

test('label code variants are recognised; unrelated questions are ignored', () => {
  const p = buildPayload({ answers: { IC1: 5, PC1: 5, SC1: 5 } });
  p.data.fields.push(
    { key: 'a', label: '[IC2] Bracketed form', type: 'LINEAR_SCALE', value: 1 },
    { key: 'b', label: 'ic3 - lower case and dash', type: 'LINEAR_SCALE', value: 1 },
    { key: 'c', label: 'ICE cream preference', type: 'LINEAR_SCALE', value: 1 }, // not a code
    { key: 'd', label: 'How did you hear about GBFP?', type: 'INPUT_TEXT', value: 'x' },
  );
  const r = scoreSubmission(p, c5);
  assert.equal(r.itemCounts.intellectual, 3);
  assert.equal(r.scores.intellectual, 33.3);
});

test('answers outside the configured scale are rejected', () => {
  assert.throws(() => scoreSubmission(buildPayload({ answers: { IC1: 7, PC1: 3, SC1: 3 } }), c5), ScoringError);
});

test('a dimension without mapped answers is rejected with a clear message', () => {
  assert.throws(
    () => scoreSubmission(buildPayload({ answers: { IC1: 3, PC1: 3 } }), c5),
    (e) => e instanceof ScoringError && /Social Capital/.test(e.message),
  );
});

test('method A: mapping by Tally field key', () => {
  const config = {
    ...c5,
    ENABLE_LABEL_CODES: false,
    QUESTION_KEY_MAP: {
      k1: { dimension: 'intellectual' },
      k2: { dimension: 'psychological', reverse: true },
      k3: { dimension: 'social' },
    },
  };
  const p = buildPayload({ answers: {} });
  p.data.fields.push(
    { key: 'k1', label: 'Any wording', type: 'LINEAR_SCALE', value: 4 },
    { key: 'k2', label: 'Any wording', type: 'LINEAR_SCALE', value: 4 },
    { key: 'k3', label: 'Any wording', type: 'RATING', value: 2 },
  );
  const r = scoreSubmission(p, config);
  assert.deepEqual(r.scores, { overall: 41.7, intellectual: 75, psychological: 25, social: 25 });
});

test('multiple-choice and matrix questions are supported', () => {
  const opts = ['1 - Strongly disagree', '2', '3', '4', '5 - Strongly agree'].map((t, i) => ({ id: `o${i}`, text: t }));
  const p = buildPayload({ answers: {} });
  p.data.fields.push(
    { key: 'm1', label: 'IC1. Choice', type: 'MULTIPLE_CHOICE', value: ['o3'], options: opts }, // 4 → 75
    {
      key: 'mx',
      label: 'Matrix',
      type: 'MATRIX',
      rows: [
        { id: 'r1', text: 'PC1. Row one' },
        { id: 'r2', text: 'SC1. Row two' },
      ],
      columns: opts.map((o) => ({ id: o.id, text: o.text })),
      value: { r1: ['o4'], r2: ['o0'] }, // 5 → 100, 1 → 0
    },
  );
  const r = scoreSubmission(p, c5);
  assert.deepEqual(r.scores, { overall: 58.3, intellectual: 75, psychological: 100, social: 0 });
});

test('participant name, token and test flag are extracted', () => {
  const token = newToken();
  const r = scoreSubmission(buildPayload({ answers: { IC1: 3, PC1: 3, SC1: 3 }, name: 'Ana Test', token }), c5);
  assert.equal(r.participantName, 'Ana Test');
  assert.equal(r.token, token);
  assert.equal(r.isTest, true);
  const real = scoreSubmission(buildPayload({ answers: { IC1: 3, PC1: 3, SC1: 3 }, test: null }), c5);
  assert.equal(real.isTest, false);
});

test('interpretation identifies highest, lowest and balance from the real scores', () => {
  const i = interpret({ overall: 62.5, intellectual: 75, psychological: 50, social: 62.5 });
  assert.deepEqual(i.highest.map((d) => d.id), ['intellectual']);
  assert.deepEqual(i.lowest.map((d) => d.id), ['psychological']);
  assert.equal(i.balance.type, 'uneven'); // spread 25
  assert.equal(i.development[0].dimension, 'Psychological Capital');
  assert.ok(i.strengths.every((s) => s.dimension !== 'Psychological Capital'));

  const eq = interpret({ overall: 50, intellectual: 50, psychological: 50, social: 50 });
  assert.equal(eq.allEqual, true);
  assert.equal(eq.balance.type, 'balanced');
});
