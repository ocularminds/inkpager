import type { z } from 'zod';
import { Contact } from '../model/contact.js';
import { Device } from '../model/device.js';
import { Feed } from '../model/feed.js';
import { Entry } from '../model/entry.js';
import { Page } from '../model/page.js';
import { Rule } from '../model/rule.js';
import { Settings, defaultSettings } from '../model/settings.js';
import { Signal } from '../model/signal.js';
import type { Data, Db, DocSnap, Unsubscribe } from './kit.js';

export type Coll = 'entries' | 'signals' | 'pages' | 'devices' | 'contacts' | 'rules' | 'feeds';

export const paths = {
  coll: (uid: string, c: Coll) => `users/${uid}/${c}`,
  doc: (uid: string, c: Coll, id: string) => `users/${uid}/${c}/${id}`,
  settings: (uid: string) => `users/${uid}/config/settings`,
  privateFeeds: (uid: string) => `users/${uid}/private/feeds`,
};

const SCHEMAS = { entries: Entry, signals: Signal, pages: Page, devices: Device, contacts: Contact, rules: Rule, feeds: Feed } as const;
export type Model<C extends Coll> = z.infer<(typeof SCHEMAS)[C]>;

export interface Live<T> { items: T[]; fromCache: boolean; pendingWrites: boolean }

/** Strip Firestore-only fields (TTL timestamps) and validate. Invalid docs are skipped, not fatal. */
export function decode<C extends Coll>(c: C, id: string, data: Data | undefined): Model<C> | null {
  if (!data) return null;
  const { expireAt: _expireAt, ...rest } = data;
  const r = SCHEMAS[c].safeParse({ ...rest, id });
  if (!r.success) {
    console.warn(`[inkpager] invalid ${c}/${id}`, r.error.issues.slice(0, 3));
    return null;
  }
  return r.data as Model<C>;
}

export const newId = (db: Db, uid: string, c: Coll) => db.kit.newId(db.fs, paths.coll(uid, c));

/** Live query (served from the offline cache when offline). Soft-deleted docs are hidden. */
export function watch<C extends Coll>(db: Db, uid: string, c: C, constraints: unknown[], cb: (live: Live<Model<C>>) => void): Unsubscribe {
  const q = db.kit.query(db.fs, paths.coll(uid, c), ...constraints);
  return db.kit.watchQuery(q, (snap) => {
    const items: Model<C>[] = [];
    for (const d of snap.docs) {
      const m = decode(c, d.id, d.data());
      if (m && !(m as { deletedAt?: number | null }).deletedAt) items.push(m);
    }
    cb({ items, fromCache: snap.metadata.fromCache, pendingWrites: snap.metadata.hasPendingWrites });
  }, (e) => console.warn('[inkpager] watch', c, e));
}

export function watchOne<C extends Coll>(db: Db, uid: string, c: C, id: string, cb: (m: Model<C> | null) => void): Unsubscribe {
  return db.kit.watchDoc(db.kit.doc(db.fs, paths.doc(uid, c, id)), (s: DocSnap) => cb(s.exists() ? decode(c, s.id, s.data()) : null));
}

export async function getOne<C extends Coll>(db: Db, uid: string, c: C, id: string): Promise<Model<C> | null> {
  const s = await db.kit.getDoc(db.kit.doc(db.fs, paths.doc(uid, c, id)));
  return s.exists() ? decode(c, s.id, s.data()) : null;
}

/** Create/overwrite a document. Returns immediately (offline-safe); the write syncs in the background. */
export function put<C extends Coll>(db: Db, uid: string, c: C, value: Model<C>, ttlMs?: number): void {
  const { id, ...data } = value as Model<C> & { id: string };
  const payload: Data = { ...data };
  if (ttlMs) payload.expireAt = db.kit.timestamp(Date.now() + ttlMs);
  void db.kit.setDoc(db.kit.doc(db.fs, paths.doc(uid, c, id)), payload).catch((e) => console.error('[inkpager] put failed', c, id, e));
}

/** Field-path patch (never a whole-doc overwrite) so concurrent edits on other fields survive. */
export function patch(db: Db, uid: string, c: Coll, id: string, fields: Data): Promise<void> {
  return db.kit.updateDoc(db.kit.doc(db.fs, paths.doc(uid, c, id)), { ...fields, updatedAt: Date.now() });
}

export function merge(db: Db, uid: string, c: Coll, id: string, fields: Data): Promise<void> {
  return db.kit.setDoc(db.kit.doc(db.fs, paths.doc(uid, c, id)), fields, true);
}

export function watchSettings(db: Db, uid: string, tz: string, cb: (s: Settings) => void): Unsubscribe {
  return db.kit.watchDoc(db.kit.doc(db.fs, paths.settings(uid)), (s) => {
    const r = Settings.safeParse(s.data());
    cb(r.success ? r.data : defaultSettings(tz));
  });
}

export function saveSettings(db: Db, uid: string, s: Settings): Promise<void> {
  return db.kit.setDoc(db.kit.doc(db.fs, paths.settings(uid)), s as unknown as Data);
}

/** Common live queries. */
export const queries = {
  openEntries: (db: Db) => [db.kit.where('status', '==', 'open')],
  activePages: (db: Db) => [db.kit.where('state', 'in', ['new', 'delivered', 'snoozed'])],
  feedbackPages: (db: Db) => [db.kit.where('feedback', 'in', ['should_not_page', 'should_page']), db.kit.limit(10)],
  recentPages: (db: Db, n = 50) => [db.kit.orderBy('createdAt', 'desc'), db.kit.limit(n)],
  pendingAi: (db: Db) => [db.kit.where('ai.state', 'in', ['pending', 'leased'])],
  all: () => [] as unknown[],
};
