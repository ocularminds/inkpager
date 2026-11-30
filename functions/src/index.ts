import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { logger } from 'firebase-functions';
import { Page, Signal, fallbackTriage } from '@inkpager/core';
import { adminStore } from './store.js';
import { AI_TIMEOUT_MS, digestPage, handlePageWrite, handleSignal, isVipSender } from './pipeline.js';
import { defineBoolean, defineString } from 'firebase-functions/params';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { createFeedToken as issueFeedToken, revokeFeed as revoke, setCalendarFeeds as saveCalendarFeeds } from './feeds/tokens.js';
import { ingest as ingestMail } from './feeds/ingest.js';
import { pollUserCalendars } from './calendar/poll.js';
import { mintAppCheckToken as mint } from './appcheck/mint.js';
import { deleteUserData, exportUserData } from './account/data.js';

initializeApp();
const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });
const store = adminStore(db);
const REGION = 'us-central1'; // Firestore is nam5; triggers run next to it

function decode<T>(schema: { safeParse(v: unknown): { success: boolean; data?: T } }, id: string, data: FirebaseFirestore.DocumentData | undefined): T | null {
  if (!data) return null;
  const { expireAt: _e, ...rest } = data;
  const r = schema.safeParse({ ...rest, id });
  return r.success ? (r.data as T) : null;
}

/** Signal state machine: prefilter → (AI on clients) → page. Idempotent; each write re-triggers. */
export const onSignalWrite = onDocumentWritten({ document: 'users/{uid}/signals/{id}', region: REGION }, async (event) => {
  const after = event.data?.after;
  if (!after?.exists) return;
  const s = decode<Signal>(Signal, after.id, after.data());
  if (!s) { logger.warn('invalid signal', { path: after.ref.path }); return; }
  const step = await handleSignal(store, event.params.uid, s, Date.now());
  logger.debug('signal step', { id: s.id, step });
});

/** Page transitions → FCM fan-out (buzz / quiet sync / ack-cancel). */
export const onPageWrite = onDocumentWritten({ document: 'users/{uid}/pages/{id}', region: REGION }, async (event) => {
  const before = decode<Page>(Page, event.params.id, event.data?.before?.data());
  const after = decode<Page>(Page, event.params.id, event.data?.after?.data());
  const r = await handlePageWrite(store, event.params.uid, before, after, Date.now());
  logger.debug('page push', { id: event.params.id, r });
});

/**
 * Every minute: (1) AI timeout → deterministic fallback so a page is never lost when no worker
 * is online; (2) deliver pages whose deliverAt/snooze has passed; (3) digest for P2 batches.
 */
export const sweep = onSchedule({ schedule: 'every 1 minutes', region: REGION, timeoutSeconds: 120 }, async () => {
  const now = Date.now();
  const stale = await db.collectionGroup('signals')
    .where('ai.state', 'in', ['pending', 'leased']).where('receivedAt', '<', now - AI_TIMEOUT_MS).limit(200).get();
  for (const d of stale.docs) {
    const uid = d.ref.parent.parent!.id;
    const s = decode<Signal>(Signal, d.id, d.data());
    if (!s || s.prefilter?.verdict !== 'pass') continue;
    const [settings, contacts] = await Promise.all([store.settings(uid), store.contacts(uid)]);
    await store.applyFallbackIfPending(uid, s.id, (cur) => fallbackTriage(cur, { settings, vip: isVipSender(cur.sender, contacts) }), now);
  }

  const due = await db.collectionGroup('pages').where('state', 'in', ['new', 'snoozed']).where('deliverAt', '<=', now).limit(500).get();
  const byUser = new Map<string, Page[]>();
  for (const d of due.docs) {
    const uid = d.ref.parent.parent!.id;
    const p = decode<Page>(Page, d.id, d.data());
    if (!p) continue;
    byUser.set(uid, [...(byUser.get(uid) ?? []), p]);
    await d.ref.update({ state: 'delivered', updatedAt: now });
  }
  for (const [uid, pages] of byUser) {
    const digest = digestPage(uid, pages, now);
    if (digest) await store.createPageIfAbsent(uid, digest);
  }
  logger.info('sweep', { fallbacks: stale.size, delivered: due.size });
});

// ---------------------------------------------------------------------------------------------
// Feeds (M4) and App Check custom provider (M2). Thin handlers; logic lives in feeds/, calendar/, appcheck/.
// ---------------------------------------------------------------------------------------------

const EXTENSION_APP_IDS = defineString('EXTENSION_APP_IDS', { default: '', description: 'Comma-separated Firebase app ids allowed to mint App Check tokens (Chrome extension)' });
/** Flip to true once every client ships App Check (handoff checklist); then callables reject unattested calls. */
const ENFORCE_APP_CHECK = defineBoolean('ENFORCE_APP_CHECK', { default: false });
const callOpts = { region: REGION, enforceAppCheck: ENFORCE_APP_CHECK };
const uidOf = (auth: { uid: string } | undefined) => { if (!auth) throw new HttpsError('unauthenticated', 'sign in first'); return auth.uid; };

export const createFeedToken = onCall(callOpts, (req) => issueFeedToken(db, uidOf(req.auth), String(req.data?.kind ?? ''), String(req.data?.label ?? '')));
export const revokeFeed = onCall(callOpts, (req) => revoke(db, uidOf(req.auth), String(req.data?.feedId ?? '')));
export const setCalendarFeeds = onCall(callOpts, (req) => saveCalendarFeeds(db, uidOf(req.auth), req.data?.urls));
// Exempt from ENFORCE_APP_CHECK: this is how the extension obtains App Check tokens in the first place.
export const mintAppCheckToken = onCall({ region: REGION }, (req) =>
  mint(req.auth?.uid, req.data?.appId, EXTENSION_APP_IDS.value().split(',').map((s) => s.trim()).filter(Boolean)));

/** Privacy: download everything you own (JSON) / delete your account and all data. */
export const exportMyData = onCall(callOpts, (req) => exportUserData(db, uidOf(req.auth)));
export const deleteMyAccount = onCall(callOpts, async (req) => {
  if (req.data?.confirm !== 'DELETE') throw new HttpsError('failed-precondition', 'confirm with "DELETE"');
  await deleteUserData(db, uidOf(req.auth));
  return { deleted: true };
});

/** Gmail Apps Script endpoint (integrations/gmail/script). */
export const ingest = onRequest({ region: REGION, cors: false, maxInstances: 5 }, async (req, res) => {
  const r = await ingestMail(db, req.method, req.get('authorization'), req.body);
  res.status(r.status).json(r.body);
});

/** Every 10 min: sync each user's secret iCal URLs (calendarFeeds index → users/{uid}/private/feeds). */
export const pollCalendars = onSchedule({ schedule: 'every 10 minutes', region: REGION, timeoutSeconds: 300 }, async () => {
  const feeds = await db.collection('calendarFeeds').limit(500).get();
  for (const f of feeds.docs) {
    try {
      await pollUserCalendars(db, f.id, await store.settings(f.id));
    } catch (e) {
      logger.error('calendar poll failed', { uid: f.id, error: String(e) });
    }
  }
});
