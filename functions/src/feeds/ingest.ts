import type { Firestore } from 'firebase-admin/firestore';
import { z } from 'zod';
import { addSignal } from '../signals.js';
import { hashToken } from './tokens.js';

const Mail = z.object({
  from: z.string().max(300),
  subject: z.string().max(500).default(''),
  snippet: z.string().max(2000).default(''),
  threadId: z.string().max(200),
});
const Body = z.object({ items: z.array(Mail).max(25) });

/** Per-feed cap so a misbehaving script can't flood the pager (or AI spend). */
export const INGEST_LIMIT_PER_HOUR = 120;

export interface IngestResult { status: number; body: Record<string, unknown> }

/**
 * Gmail Apps Script → signals. Auth: `Authorization: Bearer <feed token>` (only hashes are stored).
 * Email is a private source: it is triaged on-device or by the deterministic fallback, never the cloud model.
 */
export async function ingest(db: Firestore, method: string, authHeader: string | undefined, raw: unknown): Promise<IngestResult> {
  if (method !== 'POST') return { status: 405, body: { error: 'POST only' } };
  const token = /^Bearer\s+(\S+)$/.exec(authHeader ?? '')?.[1];
  if (!token) return { status: 401, body: { error: 'missing token' } };
  const link = await db.doc(`feedTokens/${hashToken(token)}`).get();
  if (!link.exists) return { status: 401, body: { error: 'invalid token' } };
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return { status: 400, body: { error: 'invalid body', issues: parsed.error.issues.slice(0, 3).map((i) => i.message) } };
  const { uid, feedId } = link.data() as { uid: string; feedId: string };
  const now = Date.now();
  if (!(await withinLimit(db, uid, feedId, parsed.data.items.length, now))) {
    return { status: 429, body: { error: `rate limit: ${INGEST_LIMIT_PER_HOUR} items/hour per feed` } };
  }
  for (const m of parsed.data.items) {
    await addSignal(db, uid, { source: 'email', sender: m.from, title: m.subject || '(no subject)', text: m.snippet, threadKey: `mail:${m.threadId}` }, now);
  }
  await db.doc(`users/${uid}/feeds/${feedId}`).update({ lastRunAt: now });
  return { status: 200, body: { created: parsed.data.items.length } };
}

/** Fixed one-hour window counter on the feed doc (transactional). */
async function withinLimit(db: Firestore, uid: string, feedId: string, n: number, now: number): Promise<boolean> {
  const ref = db.doc(`users/${uid}/feeds/${feedId}`);
  const hour = Math.floor(now / 3_600_000);
  return db.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() ?? {};
    const used = d.rateHour === hour ? Number(d.rateCount ?? 0) : 0;
    if (used + n > INGEST_LIMIT_PER_HOUR) return false;
    tx.set(ref, { rateHour: hour, rateCount: used + n }, { merge: true });
    return true;
  });
}
