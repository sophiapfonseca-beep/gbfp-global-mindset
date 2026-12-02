/**
 * FICTITIOUS TEST DATA shaped like the real GBFP Tally form:
 * 9 dropdown questions with 4 options each, Tally calculated score fields,
 * full name, and the hidden fields token / test.
 */
import { randomBytes } from 'node:crypto';

export const OPTIONS = [
  "I don't feel capable at the moment.",
  'I feel slightly capable at the moment.',
  'I feel reasonably capable at the moment.',
  'I feel very capable at the moment.',
];

export const QUESTIONS = {
  intellectual: [
    'Keep up with global trends that may impact the industry in which I operate.',
    'Quickly understand complex topics and explain them simply to others.',
    'Know the culture, geography, history, politics, and major events of various countries.',
  ],
  psychological: [
    'Be interested in interacting with people from different cultures or living in other countries.',
    'Feel comfortable in unpredictable and challenging situations.',
    'Believe in my ability to overcome challenging situations.',
  ],
  social: [
    'Understand and work well with people from other international cultures.',
    'Build a strong network of connections with highly influential people.',
    'Enjoy talking to unfamiliar people and those with viewpoints different from my own.',
  ],
};

let n = 0;
/** answers: { intellectual: [1..4, 1..4, 1..4], psychological: [...], social: [...] } */
export function gbfpPayload({ answers, name = 'TEST – GBFP participant', token = null, test = '1', type = 'DROPDOWN' }) {
  n += 1;
  const fields = [{ key: 'question_name', label: 'Full name', type: 'INPUT_TEXT', value: name }];
  const sums = {};
  for (const [dim, texts] of Object.entries(QUESTIONS)) {
    sums[dim] = 0;
    texts.forEach((label, i) => {
      const options = OPTIONS.map((text, j) => ({ id: `${dim}${i}_opt${j}_${randomBytes(2).toString('hex')}`, text }));
      const chosen = answers[dim][i]; // 1..4
      sums[dim] += chosen;
      fields.push({ key: `question_${dim}_${i}`, label, type, value: [options[chosen - 1].id], options });
    });
  }
  fields.push(
    { key: 'calc_i', label: 'Intellectual Score', type: 'CALCULATED_FIELDS', value: sums.intellectual },
    { key: 'calc_e', label: 'Emotional Score', type: 'CALCULATED_FIELDS', value: sums.psychological },
    { key: 'calc_s', label: 'Social Score', type: 'CALCULATED_FIELDS', value: sums.social },
    { key: 'hidden_token', label: 'token', type: 'HIDDEN_FIELDS', value: token },
    { key: 'hidden_test', label: 'test', type: 'HIDDEN_FIELDS', value: test },
  );
  return {
    eventId: `evt_gbfp_${n}`,
    eventType: 'FORM_RESPONSE',
    createdAt: '2026-12-01T12:00:00.000Z',
    data: {
      responseId: `resp_gbfp_${n}`,
      submissionId: `sub_gbfp_${n}_${randomBytes(3).toString('hex')}`,
      respondentId: `respondent_gbfp_${n}`,
      formId: 'GBFPFORM',
      formName: 'GBFP Global Mindset',
      createdAt: '2026-12-01T12:00:00.000Z',
      fields,
    },
  };
}
