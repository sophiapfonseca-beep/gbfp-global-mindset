/**
 * Persistence layer — Netlify Blobs (built into Netlify, no external service).
 *
 * Data lives in a site-wide store named "gm-results" and is reachable ONLY from
 * these server-side functions: there is no public URL for blobs, and Netlify
 * injects the access credentials into the functions automatically.
 *
 * Keys:
 *   sub/<submissionId>  → the stored result (JSON)
 *   tok/<sha256(token)> → { submissionId }   (the raw token is never stored)
 */
import { getStore } from '@netlify/blobs';

export const STORE_NAME = 'gm-results';

export class StoreConflict extends Error {
  constructor(kind) {
    super(`conflict:${kind}`);
    this.kind = kind; // 'submission' | 'token'
  }
}

const subKey = (id) => `sub/${encodeURIComponent(id)}`;
const tokKey = (hash) => `tok/${hash}`;

let cached;

export function blobsStore() {
  if (cached) return cached;
  // Strong consistency: a result written by the webhook is readable immediately.
  const blobs = getStore({ name: STORE_NAME, consistency: 'strong' });

  cached = {
    async findBySubmissionId(submissionId) {
      return blobs.get(subKey(submissionId), { type: 'json' });
    },

    async findByTokenHash(tokenHash) {
      const ref = await blobs.get(tokKey(tokenHash), { type: 'json' });
      if (!ref?.submissionId) return null;
      return blobs.get(subKey(ref.submissionId), { type: 'json' });
    },

    async insert(row) {
      // 1. Claim the token (atomic: fails if the link was already used).
      if (row.token_hash) {
        const claim = await blobs.setJSON(tokKey(row.token_hash), { submissionId: row.submission_id }, { onlyIfNew: true });
        if (!claim.modified) throw new StoreConflict('token');
      }
      // 2. Write the result (atomic: fails on a duplicate Tally delivery).
      const res = await blobs.setJSON(subKey(row.submission_id), { ...row, created_at: new Date().toISOString() }, { onlyIfNew: true });
      if (!res.modified) {
        if (row.token_hash) await blobs.delete(tokKey(row.token_hash));
        throw new StoreConflict('submission');
      }
    },

    /** Points a new token at an existing result and revokes the previous one. */
    async setTokenHash(submissionId, tokenHash) {
      const row = await blobs.get(subKey(submissionId), { type: 'json' });
      if (!row) return null;
      if (row.token_hash) await blobs.delete(tokKey(row.token_hash));
      await blobs.setJSON(tokKey(tokenHash), { submissionId });
      await blobs.setJSON(subKey(submissionId), { ...row, token_hash: tokenHash });
      return row;
    },

    async listAll() {
      const rows = [];
      for await (const page of blobs.list({ prefix: 'sub/', paginate: true })) {
        const batch = await Promise.all(page.blobs.map((b) => blobs.get(b.key, { type: 'json' })));
        rows.push(...batch.filter(Boolean));
      }
      return rows;
    },

    async deleteSubmission(submissionId) {
      const row = await blobs.get(subKey(submissionId), { type: 'json' });
      if (!row) return false;
      if (row.token_hash) await blobs.delete(tokKey(row.token_hash));
      await blobs.delete(subKey(submissionId));
      return true;
    },
  };
  return cached;
}
