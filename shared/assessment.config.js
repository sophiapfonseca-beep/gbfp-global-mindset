/**
 * ============================================================================
 *  GLOBAL MINDSET ASSESSMENT — EDITABLE CONFIGURATION
 * ============================================================================
 *
 *  This is the ONLY file you need to edit to adapt the scoring to your Tally
 *  questionnaire. Everything marked  >>> FILL IN <<<  must be confirmed by you.
 *
 *  After editing, redeploy the site (Netlify does this automatically on push).
 *  Each stored result records SCORING_VERSION, so change it whenever you
 *  change the rules below.
 * ============================================================================
 */

/** Change this string every time you change the scoring rules. */
export const SCORING_VERSION = '1.1.0';

/**
 * >>> FILL IN <<<  Answer scale used by the scored questions in Tally.
 * Must match the "Linear scale" (or Rating) settings of your questions.
 * Example: a 1–5 Likert scale → { min: 1, max: 5 }; 1–7 → { min: 1, max: 7 }.
 * Answers outside this range are rejected (the webhook returns 422).
 */
export const SCALE = { min: 1, max: 4 };
// GBFP questionnaire: 4 options per question, scored by their position:
// 1 = "I don't feel capable at the moment." … 4 = "I feel very capable at the moment."
// With 3 questions per capital, the raw sum per capital ranges from 3 to 12,
// which the report shows on a 0–100 scale: (sum − 3) / 9 × 100.

/**
 * The three dimensions (Javidan & Bowen, 2013).
 * `code` is the prefix used to tag questions (see QUESTION MAPPING below).
 * `weight` controls the contribution to the overall score (equal by default).
 */
export const DIMENSIONS = [
  { id: 'intellectual', code: 'IC', label: 'Intellectual Capital', weight: 1 },
  { id: 'psychological', code: 'PC', label: 'Psychological Capital', weight: 1 },
  { id: 'social', code: 'SC', label: 'Social Capital', weight: 1 },
];

/**
 * ----------------------------------------------------------------------------
 *  QUESTION MAPPING — how each Tally question is linked to a dimension
 * ----------------------------------------------------------------------------
 *  Two methods are supported. You may use either one, or both at once.
 *
 *  METHOD A — Mapping by Tally field key (recommended: respondents see nothing)
 *    Fill QUESTION_KEY_MAP with the "key" of each question as it appears in the
 *    Tally webhook payload (Tally → Integrations → Webhooks → event log), e.g.
 *
 *      'question_mVGEg3': { dimension: 'intellectual' },
 *      'question_3EKz4n': { dimension: 'psychological', reverse: true },
 *
 *  METHOD B — Mapping by code at the start of the question label
 *    Start the question text in Tally with a code: IC1, IC2 … PC1 … SC1 …
 *    A trailing "R" marks a reverse-scored item (e.g. "PC4R").
 *    Accepted forms: "IC1. I follow…", "[IC1] I follow…", "IC1 - I follow…".
 *    Simple, but the codes are visible to respondents.
 *
 *  The number of questions per dimension is NOT fixed here: every mapped
 *  question counts. Each dimension needs at least MIN_ITEMS_PER_DIMENSION
 *  answered items, otherwise the submission is rejected with a clear error.
 * ----------------------------------------------------------------------------
 */

/** >>> FILL IN (Method A) <<<  Leave empty if you use Method B only. */
export const QUESTION_KEY_MAP = {
  // 'question_xxxxxx': { dimension: 'intellectual' },
  // 'question_yyyyyy': { dimension: 'psychological', reverse: true },
  // 'question_zzzzzz': { dimension: 'social' },
};

/**
 * METHOD C — Mapping by the exact question text (used by the GBFP form).
 * Matching ignores upper/lower case, extra spaces and the final full stop.
 * If you edit a question's wording in Tally, edit it here too.
 */
export const QUESTION_TEXT_MAP = {
  // Intellectual Capital
  'Keep up with global trends that may impact the industry in which I operate': { dimension: 'intellectual' },
  'Quickly understand complex topics and explain them simply to others': { dimension: 'intellectual' },
  'Know the culture, geography, history, politics, and major events of various countries': { dimension: 'intellectual' },
  // Psychological Capital ("Emotional Capital" in the GBFP questionnaire)
  'Be interested in interacting with people from different cultures or living in other countries': { dimension: 'psychological' },
  'Feel comfortable in unpredictable and challenging situations': { dimension: 'psychological' },
  'Believe in my ability to overcome challenging situations': { dimension: 'psychological' },
  // Social Capital
  'Understand and work well with people from other international cultures': { dimension: 'social' },
  'Build a strong network of connections with highly influential people': { dimension: 'social' },
  'Enjoy talking to unfamiliar people and those with viewpoints different from my own': { dimension: 'social' },
};

/** Method B on/off. */
export const ENABLE_LABEL_CODES = true;

/** Minimum answered items required in each dimension. */
export const MIN_ITEMS_PER_DIMENSION = 1;

/**
 * Participant identification fields.
 * The name is read from the first field whose key is listed in NAME_FIELD_KEYS,
 * or, failing that, the first text field whose label matches NAME_LABEL_PATTERN.
 * The same logic applies to e-mail (optional — stored only if present).
 */
export const NAME_FIELD_KEYS = []; // >>> optional: e.g. ['question_abc123']
export const NAME_LABEL_PATTERN = /\b(full\s*name|name|nome(\s*completo)?)\b/i;
export const EMAIL_FIELD_KEYS = [];
export const EMAIL_LABEL_PATTERN = /\b(e-?mail)\b/i;

/**
 * Tally hidden fields (Tally → form → "Hidden fields" block).
 * TOKEN: created by this site before opening the form; it links the
 *        submission to the participant's private results page.
 * TEST:  when "1", the result is stored and displayed as TEST DATA.
 */
export const HIDDEN_FIELDS = { token: 'token', test: 'test' };

/**
 * Reading bands used to phrase the interpretation (0–100 scale).
 * These are descriptive labels for development feedback — NOT norms,
 * cut-offs or pass/fail criteria. >>> Adjust if your program has its own. <<<
 */
export const BANDS = [
  { id: 'emerging', min: 0, label: 'Emerging' },
  { id: 'developing', min: 40, label: 'Developing' },
  { id: 'established', min: 60, label: 'Established' },
  { id: 'advanced', min: 80, label: 'Advanced' },
];

/**
 * Balance between the three dimensions = highest minus lowest score.
 * spread <= balanced → "balanced profile"; <= moderate → "moderately uneven";
 * otherwise → "uneven profile".
 */
export const BALANCE_THRESHOLDS = { balanced: 10, moderate: 20 };

/**
 * DIRECT MODE (/r page) — the Tally form redirects with its own calculated
 * sums in the address, e.g. /r?n=Ana&i=9&e=5&s=11
 *   n = participant name, i = Intellectual Score, e = Emotional Score
 *   (shown as Psychological Capital), s = Social Score.
 * Each sum comes from 3 questions worth 1–4 points, so it ranges 3–12 and is
 * shown as 0–100: (sum − min) / (max − min) × 100.
 */
export const DIRECT_SUM_RANGE = { min: 3, max: 12 };
