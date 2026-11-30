import { queries, watch, watchSettings, type Db } from '@inkpager/core/store';
import { localTz, patchStore, type Stores } from './model';

/** Live Firestore subscriptions (served from the offline cache when offline). Returns a stop function. */
export function startLive(db: Db, uid: string, stores: Stores): () => void {
  const subs = [
    watchSettings(db, uid, localTz, (settings) => patchStore(stores.data, { settings })),
    watch(db, uid, 'entries', queries.openEntries(db), (l) => patchStore(stores.data, { entries: l.items, pendingWrites: l.pendingWrites })),
    watch(db, uid, 'contacts', queries.all(), (l) => patchStore(stores.data, { contacts: l.items })),
    watch(db, uid, 'rules', queries.all(), (l) => patchStore(stores.data, { rules: l.items })),
    watch(db, uid, 'devices', queries.all(), (l) => patchStore(stores.data, { devices: l.items })),
    watch(db, uid, 'feeds', queries.all(), (l) => patchStore(stores.data, { feeds: l.items })),
    watch(db, uid, 'pages', queries.feedbackPages(db), (l) => patchStore(stores.data, { feedback: l.items })),
    watch(db, uid, 'pages', queries.activePages(db), (l) => stores.pages.set(l.items)),
  ];
  return () => subs.forEach((u) => u());
}
