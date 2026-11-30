import { patchStore, type Stores } from './model';

/** Online/offline for the status line. Web: browser events. Native: NetInfo (M3). Returns a stop function. */
export function startNetwork(stores: Stores): () => void {
  const g = globalThis as { navigator?: { onLine?: boolean }; addEventListener?: (t: string, f: () => void) => void; removeEventListener?: (t: string, f: () => void) => void };
  if (!g.addEventListener) return () => {};
  const update = () => patchStore(stores.status, { online: g.navigator?.onLine !== false });
  update();
  g.addEventListener('online', update);
  g.addEventListener('offline', update);
  return () => { g.removeEventListener?.('online', update); g.removeEventListener?.('offline', update); };
}
