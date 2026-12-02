import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDirectParams } from '../shared/direct.js';

const q = (s) => new URLSearchParams(s);

test('direct mode: Tally sums 3–12 become 0–100', () => {
  const r = parseDirectParams(q('n=Ana%20Souza&i=9&e=5&s=11'));
  assert.equal(r.ok, true);
  assert.equal(r.data.participantName, 'Ana Souza');
  assert.deepEqual(r.data.scores, { intellectual: 66.7, psychological: 22.2, social: 88.9, overall: 59.3 });
  assert.deepEqual(r.data.raw, { intellectual: 9, psychological: 5, social: 11 });
  assert.deepEqual(parseDirectParams(q('i=12&e=12&s=12')).data.scores, { intellectual: 100, psychological: 100, social: 100, overall: 100 });
  assert.deepEqual(parseDirectParams(q('i=3&e=3&s=3')).data.scores, { intellectual: 0, psychological: 0, social: 0, overall: 0 });
});

test('direct mode: missing or out-of-range sums are rejected', () => {
  assert.equal(parseDirectParams(q('i=9&e=5')).ok, false);
  assert.equal(parseDirectParams(q('i=13&e=5&s=5')).ok, false);
  assert.equal(parseDirectParams(q('i=@Intellectual&e=5&s=5')).ok, false);
});
