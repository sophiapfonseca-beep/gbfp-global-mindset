import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreSubmission, ScoringError } from '../shared/scoring.js';
import { gbfpPayload } from './gbfp-form.js';

test('GBFP form: all "very capable" = 100, all "don\'t feel capable" = 0', () => {
  const hi = scoreSubmission(gbfpPayload({ answers: { intellectual: [4, 4, 4], psychological: [4, 4, 4], social: [4, 4, 4] } }));
  assert.deepEqual(hi.scores, { overall: 100, intellectual: 100, psychological: 100, social: 100 });
  const lo = scoreSubmission(gbfpPayload({ answers: { intellectual: [1, 1, 1], psychological: [1, 1, 1], social: [1, 1, 1] } }));
  assert.deepEqual(lo.scores, { overall: 0, intellectual: 0, psychological: 0, social: 0 });
});

test('GBFP form: each question goes to the right capital; sum 3–12 maps to 0–100', () => {
  // Intellectual 4+3+2 = 9  → (9−3)/9 = 66.7
  // Psychological 2+2+1 = 5 → (5−3)/9 = 22.2
  // Social 4+4+3 = 11       → (11−3)/9 = 88.9
  const r = scoreSubmission(gbfpPayload({ answers: { intellectual: [4, 3, 2], psychological: [2, 2, 1], social: [4, 4, 3] } }));
  assert.equal(r.scores.intellectual, 66.7);
  assert.equal(r.scores.psychological, 22.2);
  assert.equal(r.scores.social, 88.9);
  assert.equal(r.scores.overall, 59.3); // mean of the unrounded dimension values
  assert.deepEqual(r.itemCounts, { intellectual: 3, psychological: 3, social: 3 });
  assert.equal(r.participantName, 'TEST – GBFP participant');
});

test('GBFP form: also works if the questions are single-choice instead of dropdown', () => {
  const r = scoreSubmission(gbfpPayload({ type: 'MULTIPLE_CHOICE', answers: { intellectual: [2, 2, 2], psychological: [3, 3, 3], social: [1, 2, 3] } }));
  assert.deepEqual(r.scores, { overall: 44.4, intellectual: 33.3, psychological: 66.7, social: 33.3 });
});

test('GBFP form: matching tolerates case, spacing and a missing final full stop', () => {
  const p = gbfpPayload({ answers: { intellectual: [4, 4, 4], psychological: [4, 4, 4], social: [4, 4, 4] } });
  p.data.fields[1].label = '  keep up with GLOBAL trends   that may impact the industry in which I operate ';
  assert.equal(scoreSubmission(p).itemCounts.intellectual, 3);
});

test('GBFP form: a renamed question is reported instead of silently ignored', () => {
  const p = gbfpPayload({ answers: { intellectual: [4, 4, 4], psychological: [4, 4, 4], social: [4, 4, 4] } });
  for (const f of p.data.fields) if (f.key.startsWith('question_social')) f.label = `Renamed ${f.label}`;
  assert.throws(() => scoreSubmission(p), (e) => e instanceof ScoringError && /Social Capital/.test(e.message));
});
