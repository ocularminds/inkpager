import type { ReminderFire } from '../schedule/reminders.js';
import type { Entry } from '../model/entry.js';
import type { Page } from '../model/page.js';
import type { Settings } from '../model/settings.js';
import type { Signal, SignalSource } from '../model/signal.js';
import type { Priority } from '../model/common.js';
import { parseCapture, type KnownContact } from '../parse/capture.js';
import { pendingAi } from '../ai/lease.js';
import type { Db } from './kit.js';
import { newId, patch, paths, put } from './repos.js';

const SIGNAL_TTL = 7 * 24 * 3600_000;

/**
 * Capture: deterministic parse → local write (instant, offline-safe) → ai.state=pending so any
 * online AI worker enriches it through Firebase AI Logic.
 */
export function captureEntry(db: Db, uid: string, args: {
  text: string; deviceId: string; settings: Settings; contacts: KnownContact[]; now?: number;
}): Entry {
  const now = args.now ?? Date.now();
  const d = parseCapture(args.text, { now, settings: args.settings, contacts: args.contacts });
  const entry: Entry = {
    id: newId(db, uid, 'entries'), createdAt: now, updatedAt: now, rev: 0, deletedAt: null,
    kind: d.kind, title: d.title, raw: args.text, tz: args.settings.tz,
    start: d.start, end: d.end, allDay: d.allDay, due: d.due, remindAt: d.remindAt,
    status: 'open', contactIds: d.contactIds, contactNames: d.contactNames,
    source: { kind: 'capture', device: args.deviceId }, userEdited: [],
    headline: d.headline, priority: d.priority, ai: pendingAi('parseCapture'),
  };
  put(db, uid, 'entries', entry);
  return entry;
}

/** User edit: record touched fields in userEdited so later AI passes never overwrite them. */
export function editEntry(db: Db, uid: string, entry: Entry, fields: Partial<Entry>): Promise<void> {
  const touched = Object.keys(fields);
  const userEdited = [...new Set([...entry.userEdited, ...touched])];
  return patch(db, uid, 'entries', entry.id, { ...fields, userEdited });
}

export function setEntryStatus(db: Db, uid: string, id: string, status: Entry['status']): Promise<void> {
  return patch(db, uid, 'entries', id, { status });
}

export function ackPage(db: Db, uid: string, id: string, deviceId: string): Promise<void> {
  return patch(db, uid, 'pages', id, { state: 'acked', ackedBy: deviceId, ackedAt: Date.now() });
}

export function snoozePage(db: Db, uid: string, id: string, until: number): Promise<void> {
  return patch(db, uid, 'pages', id, { state: 'snoozed', snoozeUntil: until, deliverAt: until });
}

export function pageFeedback(db: Db, uid: string, id: string, feedback: NonNullable<Page['feedback']>): Promise<void> {
  return patch(db, uid, 'pages', id, { feedback });
}

/** Dev/test helper and the same shape feeds use: create a raw signal for triage. */
export function createSignal(db: Db, uid: string, args: {
  source: SignalSource; title: string; text: string; app?: string; sender?: string; threadKey?: string; deviceId?: string;
}): Signal {
  const now = Date.now();
  const s: Signal = {
    id: newId(db, uid, 'signals'), createdAt: now, updatedAt: now, rev: 0, deletedAt: null,
    source: args.source, title: args.title, text: args.text.slice(0, 500), app: args.app, sender: args.sender,
    threadKey: args.threadKey, device: args.deviceId, receivedAt: now, ai: pendingAi('triageSignal'),
  };
  put(db, uid, 'signals', s, SIGNAL_TTL);
  return s;
}

export function priorityLabel(p: Priority): string {
  return ['', 'NOISE', 'LATER', 'INFO', 'SOON', 'NOW'][p]!;
}

/**
 * A reminder came due on this device: create its page exactly once across devices
 * (deterministic id + create-if-absent transaction). Returns false if offline or already present.
 */
export async function firePageForReminder(db: Db, uid: string, fire: ReminderFire): Promise<boolean> {
  const ref = db.kit.doc(db.fs, paths.doc(uid, 'pages', fire.key));
  return db.kit.runTransaction(db.fs, async (tx) => {
    if ((await tx.get(ref)).exists()) return false;
    const now = Date.now();
    const page: Omit<Page, 'id'> = {
      createdAt: now, updatedAt: now, rev: 0, headline: fire.headline, priority: fire.priority,
      reason: 'Scheduled reminder', sourceRef: { coll: 'entries', id: fire.entryId }, idempotencyKey: fire.key,
      state: 'delivered', deliverAt: fire.fireAt, count: 1, adjustments: [], triage: { by: 'schedule' },
    };
    tx.set(ref, { ...page, expireAt: db.kit.timestamp(now + PAGE_TTL) });
    return true;
  });
}
const PAGE_TTL = 30 * 24 * 3600_000;
