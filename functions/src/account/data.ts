import type { Firestore } from 'firebase-admin/firestore';
import { getAuth, type Auth } from 'firebase-admin/auth';

/** Per-user subcollections (users/{uid}/...). Keep in sync with firebase/firestore.rules. */
export const USER_COLLECTIONS = ['entries', 'signals', 'pages', 'devices', 'contacts', 'rules', 'feeds', 'config', 'diagnostics', 'private'] as const;
const EXPORT_SKIP = new Set(['private', 'diagnostics']); // secrets (iCal URLs) and internal logs are not exported

/** Everything the user owns, as plain JSON (TTL timestamps converted to millis). */
export async function exportUserData(db: Firestore, uid: string): Promise<Record<string, Record<string, unknown>>> {
  const out: Record<string, Record<string, unknown>> = {};
  for (const c of USER_COLLECTIONS) {
    if (EXPORT_SKIP.has(c)) continue;
    const snap = await db.collection(`users/${uid}/${c}`).get();
    out[c] = Object.fromEntries(snap.docs.map((d) => [d.id, plain(d.data())]));
  }
  return out;
}

/**
 * Delete the account: all user data (recursive), feed-token index entries, the calendar poll index and the Auth user.
 * Idempotent; safe to retry.
 */
export async function deleteUserData(db: Firestore, uid: string, opts: { auth?: Auth; deleteAuth?: boolean } = {}): Promise<void> {
  const tokens = await db.collection('feedTokens').where('uid', '==', uid).get();
  const batch = db.batch();
  tokens.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(db.doc(`calendarFeeds/${uid}`));
  await batch.commit();
  await db.recursiveDelete(db.doc(`users/${uid}`));
  if (opts.deleteAuth !== false) await (opts.auth ?? getAuth()).deleteUser(uid).catch((e: { code?: string }) => { if (e.code !== 'auth/user-not-found') throw e; });
}

function plain(v: unknown): unknown {
  if (v && typeof v === 'object') {
    if ('toMillis' in v && typeof (v as { toMillis: unknown }).toMillis === 'function') return (v as { toMillis(): number }).toMillis();
    if (Array.isArray(v)) return v.map(plain);
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  }
  return v;
}
