import { createHash, randomBytes } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { isAllowedCalendarUrl } from '../calendar/fetch.js';

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** Issue a feed token (shown once). Only its SHA-256 is stored: feedTokens/{hash} → {uid, feedId}. */
export async function createFeedToken(db: Firestore, uid: string, kind: string, label: string): Promise<{ feedId: string; token: string }> {
  if (kind !== 'gmail_script') throw new HttpsError('invalid-argument', 'unsupported feed kind');
  const token = randomBytes(32).toString('base64url');
  const hash = hashToken(token);
  const feed = db.collection(`users/${uid}/feeds`).doc();
  const now = Date.now();
  const batch = db.batch();
  batch.set(db.doc(`feedTokens/${hash}`), { uid, feedId: feed.id, kind, createdAt: now });
  batch.set(feed, { kind, label: label.slice(0, 60) || 'Gmail', status: 'active', tokenHash: hash, createdAt: now, lastRunAt: null });
  await batch.commit();
  return { feedId: feed.id, token };
}

export async function revokeFeed(db: Firestore, uid: string, feedId: string): Promise<void> {
  const ref = db.doc(`users/${uid}/feeds/${feedId}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'feed not found');
  const batch = db.batch();
  const hash = snap.get('tokenHash') as string | undefined;
  if (hash) batch.delete(db.doc(`feedTokens/${hash}`));
  batch.update(ref, { status: 'revoked', tokenHash: null });
  await batch.commit();
}

/** Store secret iCal URLs server-side (clients can write but never read private/), plus a poll index doc. */
export async function setCalendarFeeds(db: Firestore, uid: string, urls: unknown): Promise<{ count: number }> {
  if (!Array.isArray(urls) || urls.length > 5 || !urls.every((u) => typeof u === 'string' && isAllowedCalendarUrl(u))) {
    throw new HttpsError('invalid-argument', 'up to 5 public https iCal URLs');
  }
  const batch = db.batch();
  batch.set(db.doc(`users/${uid}/private/feeds`), { icalUrls: urls, updatedAt: Date.now(), lastRunAt: null }, { merge: true });
  // Owner-readable status (the URLs themselves stay in private/).
  batch.set(db.doc(`users/${uid}/feeds/gcal`), {
    kind: 'gcal_ical', label: 'Calendar', status: urls.length ? 'active' : 'revoked', count: urls.length,
    createdAt: Date.now(), lastRunAt: null, lastError: null,
  }, { merge: true });
  if (urls.length) batch.set(db.doc(`calendarFeeds/${uid}`), { uid, count: urls.length, updatedAt: Date.now() });
  else batch.delete(db.doc(`calendarFeeds/${uid}`));
  await batch.commit();
  return { count: urls.length };
}
