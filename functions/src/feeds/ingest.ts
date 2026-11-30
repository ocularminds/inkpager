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
  for (const m of parsed.data.items) {
    await addSignal(db, uid, { source: 'email', sender: m.from, title: m.subject || '(no subject)', text: m.snippet, threadKey: `mail:${m.threadId}` }, now);
  }
  await db.doc(`users/${uid}/feeds/${feedId}`).update({ lastRunAt: now });
  return { status: 200, body: { created: parsed.data.items.length } };
}
