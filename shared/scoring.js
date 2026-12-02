/**
 * Scoring engine — pure functions, no I/O.
 * Turns a Tally FORM_RESPONSE webhook payload into participant data and
 * 0–100 scores for the three Global Mindset dimensions.
 *
 * Used by the Netlify webhook function and by the automated tests.
 */
import * as defaultConfig from './assessment.config.js';

export class ScoringError extends Error {
  constructor(message, details) {
    super(message);
    this.name = 'ScoringError';
    this.details = details;
  }
}

const LABEL_CODE_RE = /^\s*\[?\s*(IC|PC|SC)\s*-?\s*(\d{1,3})\s*(R)?\s*\]?\s*[.:)\-–—]?\s+/i;

const round1 = (n) => Math.round(n * 10) / 10;

/** Reads a leading integer from an option text such as "4 – Agree". */
function leadingNumber(text) {
  const m = /^\s*(-?\d+(?:[.,]\d+)?)/.exec(String(text ?? ''));
  return m ? Number(m[1].replace(',', '.')) : null;
}

/** Normalises a question text for matching: case, spaces, trailing punctuation. */
export function normalizeText(text) {
  return String(text ?? '')
    .normalize('NFKC')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\s.:;!?]+$/, '')
    .toLowerCase();
}

let textIndexCache = { source: null, index: null };
function textIndex(config) {
  if (textIndexCache.source !== config.QUESTION_TEXT_MAP) {
    const index = new Map();
    for (const [text, m] of Object.entries(config.QUESTION_TEXT_MAP ?? {})) index.set(normalizeText(text), m);
    textIndexCache = { source: config.QUESTION_TEXT_MAP, index };
  }
  return textIndexCache.index;
}

/** Resolves which dimension an item belongs to, or null if not scored. */
export function resolveMapping(key, label, config = defaultConfig) {
  const byKey = config.QUESTION_KEY_MAP?.[key];
  if (byKey) {
    const dim = config.DIMENSIONS.find((d) => d.id === byKey.dimension);
    if (!dim) {
      throw new ScoringError(`QUESTION_KEY_MAP["${key}"] points to unknown dimension "${byKey.dimension}"`);
    }
    return { dimension: dim.id, reverse: Boolean(byKey.reverse), code: key };
  }
  const byText = textIndex(config).get(normalizeText(label));
  if (byText) {
    const dim = config.DIMENSIONS.find((d) => d.id === byText.dimension);
    if (!dim) throw new ScoringError(`QUESTION_TEXT_MAP points to unknown dimension "${byText.dimension}"`);
    return { dimension: dim.id, reverse: Boolean(byText.reverse), code: `${dim.code}:${normalizeText(label).slice(0, 40)}` };
  }
  if (config.ENABLE_LABEL_CODES) {
    const m = LABEL_CODE_RE.exec(String(label ?? ''));
    if (m) {
      const dim = config.DIMENSIONS.find((d) => d.code.toUpperCase() === m[1].toUpperCase());
      if (dim) {
        return { dimension: dim.id, reverse: Boolean(m[3]), code: `${m[1].toUpperCase()}${m[2]}${m[3] ? 'R' : ''}` };
      }
    }
  }
  return null;
}

/** Returns the numeric answer of a single-value field, or null if unanswered. */
function numericValue(field, config) {
  const { value } = field;
  if (value === null || value === undefined || value === '') return null;

  switch (field.type) {
    case 'LINEAR_SCALE':
    case 'RATING':
    case 'INPUT_NUMBER':
      return Number(value);
    case 'MULTIPLE_CHOICE':
    case 'DROPDOWN': {
      const ids = Array.isArray(value) ? value : [value];
      if (ids.length === 0) return null;
      if (ids.length > 1) throw new ScoringError(`Question "${field.label}" has more than one option selected`);
      const options = field.options ?? [];
      const idx = options.findIndex((o) => o.id === ids[0]);
      if (idx === -1) throw new ScoringError(`Question "${field.label}" has an unknown option id`);
      const fromText = leadingNumber(options[idx].text);
      return fromText ?? config.SCALE.min + idx;
    }
    default:
      return typeof value === 'number' ? value : leadingNumber(value);
  }
}

/** Expands a Tally MATRIX field into one item per row. */
function matrixItems(field, config) {
  const rows = field.rows ?? [];
  const cols = field.columns ?? [];
  const value = field.value ?? {};
  return rows.map((row) => {
    const selected = value[row.id];
    const colId = Array.isArray(selected) ? selected[0] : selected;
    let raw = null;
    if (colId !== undefined && colId !== null) {
      const idx = cols.findIndex((c) => c.id === colId);
      if (idx === -1) throw new ScoringError(`Matrix row "${row.text}" has an unknown column id`);
      raw = leadingNumber(cols[idx].text) ?? config.SCALE.min + idx;
    }
    return { key: `${field.key}:${row.id}`, label: row.text, raw };
  });
}

function findHidden(fields, name) {
  const f = fields.find(
    (x) => x.type === 'HIDDEN_FIELDS' && String(x.label).trim().toLowerCase() === name.toLowerCase(),
  );
  return f && f.value !== null && f.value !== undefined ? String(f.value).trim() : '';
}

function findText(fields, keys, pattern) {
  const textTypes = new Set(['INPUT_TEXT', 'INPUT_EMAIL', 'TEXTAREA', 'INPUT_PHONE_NUMBER']);
  const byKey = fields.find((f) => keys.includes(f.key) && f.value);
  if (byKey) return String(byKey.value).trim();
  const byLabel = fields.find((f) => textTypes.has(f.type) && pattern.test(String(f.label ?? '')) && f.value);
  return byLabel ? String(byLabel.value).trim() : '';
}

export function bandFor(score, config = defaultConfig) {
  const sorted = [...config.BANDS].sort((a, b) => b.min - a.min);
  return sorted.find((b) => score >= b.min) ?? sorted[sorted.length - 1];
}

/**
 * Validates the payload shape and computes the scores.
 * Throws ScoringError with a human-readable message if anything is wrong.
 */
export function scoreSubmission(payload, config = defaultConfig) {
  if (!payload || typeof payload !== 'object') throw new ScoringError('Payload is not a JSON object');
  if (payload.eventType !== 'FORM_RESPONSE') throw new ScoringError(`Unsupported eventType "${payload.eventType}"`);
  const data = payload.data;
  if (!data || !Array.isArray(data.fields)) throw new ScoringError('Payload has no data.fields array');
  const submissionId = data.submissionId || data.responseId;
  if (!submissionId) throw new ScoringError('Payload has no submissionId');

  const { min, max } = config.SCALE;
  if (!(Number.isFinite(min) && Number.isFinite(max) && max > min)) {
    throw new ScoringError('SCALE in assessment.config.js is invalid');
  }

  // 1. Collect every scored item.
  const items = [];
  for (const field of data.fields) {
    if (!field || typeof field !== 'object') continue;
    const candidates =
      field.type === 'MATRIX'
        ? matrixItems(field, config)
        : [{ key: field.key, label: field.label, field }];

    for (const c of candidates) {
      const mapping = resolveMapping(c.key, c.label, config);
      if (!mapping) continue;
      const raw = c.field ? numericValue(c.field, config) : c.raw;
      if (raw === null) continue; // unanswered optional question
      if (!Number.isFinite(raw) || raw < min || raw > max) {
        throw new ScoringError(
          `Answer ${raw} to "${c.label}" is outside the configured scale ${min}–${max}. Check SCALE in assessment.config.js.`,
        );
      }
      const normalized = ((raw - min) / (max - min)) * 100;
      items.push({
        key: c.key,
        code: mapping.code,
        dimension: mapping.dimension,
        reverse: mapping.reverse,
        raw,
        score: mapping.reverse ? 100 - normalized : normalized,
      });
    }
  }

  // 2. Aggregate per dimension (mean of item scores).
  const dimensions = {};
  const itemCounts = {};
  const missing = [];
  for (const dim of config.DIMENSIONS) {
    const own = items.filter((i) => i.dimension === dim.id);
    itemCounts[dim.id] = own.length;
    if (own.length < config.MIN_ITEMS_PER_DIMENSION) {
      missing.push(`${dim.label} (${own.length}/${config.MIN_ITEMS_PER_DIMENSION})`);
      continue;
    }
    dimensions[dim.id] = round1(own.reduce((s, i) => s + i.score, 0) / own.length);
  }
  if (missing.length) {
    throw new ScoringError(
      `Not enough mapped answers for: ${missing.join(', ')}. Check the question mapping in assessment.config.js.`,
      { itemCounts },
    );
  }

  // 3. Overall = weighted mean of dimension scores.
  const totalWeight = config.DIMENSIONS.reduce((s, d) => s + d.weight, 0);
  const overall = round1(config.DIMENSIONS.reduce((s, d) => s + dimensions[d.id] * d.weight, 0) / totalWeight);

  return {
    submissionId: String(submissionId),
    respondentId: data.respondentId ? String(data.respondentId) : null,
    formId: data.formId ? String(data.formId) : null,
    submittedAt: data.createdAt || payload.createdAt || new Date().toISOString(),
    participantName: findText(data.fields, config.NAME_FIELD_KEYS, config.NAME_LABEL_PATTERN).slice(0, 200),
    participantEmail: findText(data.fields, config.EMAIL_FIELD_KEYS, config.EMAIL_LABEL_PATTERN).slice(0, 320),
    token: findHidden(data.fields, config.HIDDEN_FIELDS.token),
    isTest: ['1', 'true', 'yes'].includes(findHidden(data.fields, config.HIDDEN_FIELDS.test).toLowerCase()),
    scores: { overall, ...dimensions },
    itemCounts,
    items: items.map(({ code, dimension, reverse, raw }) => ({ code, dimension, reverse, raw })),
    scoringVersion: config.SCORING_VERSION,
  };
}
