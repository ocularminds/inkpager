import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { logger } from 'firebase-functions';
import {
  Contact, Device, Page, Rule, Settings, Signal, defaultSettings,
  type RecentSignal, type TriageResult,
} from '@inkpager/core';
import { PAGE_TTL_MS, type Store } from './pipeline.js';
import { buildMulticast } from './push.js';

const coll = (uid: string, c: string) => `users/${uid}/${c}`;

function parseAll<T>(schema: { safeParse(v: unknown): { success: boolean; data?: T } }, docs: FirebaseFirestore.QueryDocumentSnapshot[]): T[] {
  const out: T[] = [];
  for (const d of docs) {
    const { expireAt: _e, ...data } = d.data();
    const r = schema.safeParse({ ...data, id: d.id });
    if (r.success) out.push(r.data as T);
    else logger.warn('invalid doc', { path: d.ref.path });
  }
  return out;
}

export function adminStore(db: Firestore): Store {
  return {
    async settings(uid) {
      const s = await db.doc(`users/${uid}/config/settings`).get();
      const r = Settings.safeParse(s.data());
      return r.success ? r.data : defaultSettings('UTC');
    },
    async rules(uid) { return parseAll(Rule, (await db.collection(coll(uid, 'rules')).get()).docs); },
    async contacts(uid) { return parseAll(Contact, (await db.collection(coll(uid, 'contacts')).get()).docs); },
    async devices(uid) { return parseAll(Device, (await db.collection(coll(uid, 'devices')).get()).docs); },
    async recentSignals(uid, threadKey, since) {
      const snap = await db.collection(coll(uid, 'signals')).where('threadKey', '==', threadKey).where('receivedAt', '>=', since).get();
      const sigs = parseAll<Signal>(Signal, snap.docs);
      const pageIds = [...new Set(sigs.map((s) => s.prefilter?.pageId).filter((x): x is string => !!x && x !== 'none'))];
      const pages = pageIds.length ? await db.getAll(...pageIds.map((id) => db.doc(`${coll(uid, 'pages')}/${id}`))) : [];
      const state = new Map(pages.filter((p) => p.exists).map((p) => [p.id, p.get('state') as Page['state']]));
      return sigs.map<RecentSignal>((s) => ({
        id: s.id, threadKey: s.threadKey, text: s.text, receivedAt: s.receivedAt,
        pageId: s.prefilter?.pageId, pageState: s.prefilter?.pageId ? state.get(s.prefilter.pageId) : undefined,
      }));
    },
    async recentBuzzes(uid, since) {
      const snap = await db.collection(coll(uid, 'pages')).where('createdAt', '>=', since).get();
      return snap.docs.filter((d) => (d.get('priority') ?? 0) >= 4 && d.get('triage.by') !== 'schedule').length;
    },
    async updateSignal(uid, id, fields) {
      await db.doc(`${coll(uid, 'signals')}/${id}`).update({ ...fields, updatedAt: Date.now() });
    },
    async applyFallbackIfPending(uid, id, build: (s: Signal) => TriageResult, now) {
      const ref = db.doc(`${coll(uid, 'signals')}/${id}`);
      return db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) return false;
        const { expireAt: _e, ...data } = snap.data()!;
        const s = Signal.safeParse({ ...data, id });
        if (!s.success || s.data.ai.state === 'done' || s.data.ai.state === 'skipped') return false;
        tx.update(ref, {
          result: build(s.data), updatedAt: now,
          ai: { ...s.data.ai, state: 'done', mode: 'deterministic', model: null, leaseOwner: null, leaseUntil: null, doneAt: now, specVersion: 'fallback.v1' },
        });
        return true;
      });
    },
    async createPageIfAbsent(uid, page) {
      const { id, ...data } = page;
      try {
        await db.doc(`${coll(uid, 'pages')}/${id}`).create({ ...data, expireAt: Timestamp.fromMillis(page.createdAt + PAGE_TTL_MS) });
        return true;
      } catch (e) {
        if ((e as { code?: number }).code === 6) return false; // ALREADY_EXISTS
        throw e;
      }
    },
    async bumpPage(uid, pageId, now) {
      await db.doc(`${coll(uid, 'pages')}/${pageId}`).update({ count: FieldValue.increment(1), updatedAt: now });
    },
    async push(uid, devices, data) {
      const tokens = devices.map((d) => d.fcmToken!).filter(Boolean);
      if (!tokens.length) return;
      const res = await getMessaging().sendEachForMulticast(buildMulticast(tokens, data));
      // Drop tokens FCM says are dead.
      const dead = res.responses.flatMap((r, i) =>
        !r.success && /registration-token-not-registered|invalid-registration-token/.test(r.error?.code ?? '') ? [devices[i]!] : []);
      await Promise.all(dead.map((d) => db.doc(`${coll(uid, 'devices')}/${d.id}`).update({ fcmToken: null })));
    },
  };
}

export { Page };
