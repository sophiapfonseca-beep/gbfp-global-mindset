/**
 * Reads the scores sent by the Tally redirect (direct mode) and converts each
 * capital's raw sum to the 0–100 scale. Pure function, used by the /r page
 * and by the tests.
 */
import { DIRECT_SUM_RANGE, DIMENSIONS } from './assessment.config.js';

const PARAM = { intellectual: 'i', psychological: 'e', social: 's' };
const round1 = (n) => Math.round(n * 10) / 10;

export function parseDirectParams(searchParams, range = DIRECT_SUM_RANGE) {
  const get = (k) => (searchParams.get(k) ?? '').trim();
  const scores = {};
  const sums = {};
  const problems = [];
  for (const d of DIMENSIONS) {
    const raw = get(PARAM[d.id]).replace(',', '.');
    const n = raw === '' ? NaN : Number(raw);
    if (!Number.isFinite(n)) {
      problems.push(`${d.label}: missing`);
      continue;
    }
    if (n < range.min || n > range.max) {
      problems.push(`${d.label}: ${n} is outside ${range.min}–${range.max}`);
      continue;
    }
    sums[d.id] = n;
    scores[d.id] = round1(((n - range.min) / (range.max - range.min)) * 100);
  }
  if (problems.length) return { ok: false, problems };
  const totalWeight = DIMENSIONS.reduce((t, d) => t + d.weight, 0);
  scores.overall = round1(DIMENSIONS.reduce((t, d) => t + scores[d.id] * d.weight, 0) / totalWeight);
  return {
    ok: true,
    data: {
      participantName: get('n').slice(0, 200),
      submittedAt: null,
      isTest: get('test') === '1',
      scores,
      raw: sums,
      range,
    },
  };
}
