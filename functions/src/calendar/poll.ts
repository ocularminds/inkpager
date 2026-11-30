import { createHash } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { toHeadline, type Settings } from '@inkpager/core';
import { addSignal } from '../signals.js';
import { diffCalendar, type Known } from './diff.js';
import { expandIcs, type Occurrence } from './expand.js';
import { fetchIcs, type IcsFetcher } from './fetch.js';

const HORIZON_MS = 60 * 86_400_000;
const docId = (key: string) => `gcal_${createHash('sha1').update(key).digest('hex').slice(0, 24)}`;

export interface PollResult { occurrences: number; written: number; cancelled: number; signals: number; firstRun: boolean }

/**
 * One user's calendar sync: fetch secret iCal URLs → expand next 60 days → upsert read-only `gcal` entries →
 * mark vanished future ones cancelled → gcal_change signals for changes in the next 24 h (not on the first run).
 */
export async function pollUserCalendars(db: Firestore, uid: string, settings: Settings, now = Date.now(), fetcher: IcsFetcher = fetchIcs): Promise<PollResult> {
  const privRef = db.doc(`users/${uid}/private/feeds`);
  const priv = (await privRef.get()).data() ?? {};
  const urls = (priv.icalUrls as string[] | undefined) ?? [];
  const occ: Occurrence[] = [];
  const errors: string[] = [];
  for (const [i, url] of urls.entries()) {
    try {
      const ics = await fetcher(url);
      for (const o of expandIcs(ics, { from: now, to: now + HORIZON_MS, tz: settings.tz })) occ.push({ ...o, key: `${i}:${o.key}` });
    } catch (e) {
      errors.push(`feed ${i}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (urls.length && errors.length === urls.length) {
    await privRef.set({ lastRunAt: now, lastError: errors.join('; ') }, { merge: true });
    await db.doc(`users/${uid}/feeds/gcal`).set({ lastRunAt: now, lastError: 'calendar unreachable', status: 'error' }, { merge: true });
    return { occurrences: 0, written: 0, cancelled: 0, signals: 0, firstRun: false }; // don't cancel everything on a fetch outage
  }

  const entries = db.collection(`users/${uid}/entries`);
  const existing = await entries.where('source.kind', '==', 'gcal').where('status', '==', 'open').get();
  const known: Known[] = existing.docs.map((d) => ({ key: String(d.get('source.externalId')), title: String(d.get('title')), start: Number(d.get('start')), end: Number(d.get('end')) }));
  const firstRun = !priv.lastRunAt && existing.empty;
  const byKey = new Map(known.map((k) => [k.key, k]));

  const batch = db.batch();
  let written = 0, cancelled = 0;
  for (const o of occ) {
    const k = byKey.get(o.key);
    if (k && k.title === o.title && k.start === o.start && k.end === o.end) continue;
    batch.set(entries.doc(docId(o.key)), {
      createdAt: now, updatedAt: now, rev: 0, deletedAt: null, kind: 'event', title: o.title, tz: settings.tz,
      start: o.start, end: o.end, allDay: o.allDay, status: 'open',
      remindAt: o.allDay ? [] : [o.start - settings.eventLeadMinutes * 60_000].filter((t) => t > now),
      contactIds: [], contactNames: [], userEdited: [], headline: toHeadline(o.title), priority: settings.defaults.kind.event,
      source: { kind: 'gcal', externalId: o.key, readOnly: true },
      ai: { state: 'skipped', task: 'parseCapture', attempts: 0, leaseOwner: null, leaseUntil: null },
      ...(o.location ? { body: o.location } : {}),
    }, { merge: true });
    written++;
  }
  const current = new Set(occ.map((o) => o.key));
  for (const d of existing.docs) {
    const start = Number(d.get('start'));
    if (!current.has(String(d.get('source.externalId'))) && start >= now) {
      batch.update(d.ref, { status: 'cancelled', updatedAt: now });
      cancelled++;
    }
  }
  batch.set(privRef, { lastRunAt: now, lastError: errors.length ? errors.join('; ') : null }, { merge: true });
  batch.set(db.doc(`users/${uid}/feeds/gcal`), { lastRunAt: now, lastError: errors.length ? `${errors.length} feed(s) failed` : null, status: 'active', count: urls.length }, { merge: true });
  await batch.commit();

  let signals = 0;
  if (!firstRun) {
    for (const c of diffCalendar(known, occ, now, settings.tz)) {
      await addSignal(db, uid, { source: 'gcal_change', title: c.title, text: c.text, app: 'Calendar', threadKey: `gcal:${c.key}` }, now);
      signals++;
    }
  }
  logger.info('calendar poll', { uid, occurrences: occ.length, written, cancelled, signals, firstRun, errors: errors.length });
  return { occurrences: occ.length, written, cancelled, signals, firstRun };
}
