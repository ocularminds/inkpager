import { createTransport } from '../ai/transport';
import { createDb } from '../data/db';
import { auth } from '../session/auth';
import { deviceId } from '../session/device';
import { startLive } from './live';
import { createStores, patchStore } from './model';
import { startWorker } from './worker';

/**
 * Background (headless) AI work after an FCM `work` wake-up: same live data + lease worker as the app,
 * for `ms` milliseconds, then stop. Needs a persisted sign-in; otherwise does nothing.
 */
export async function runHeadlessWork(ms: number): Promise<void> {
  const user = await new Promise<{ uid: string } | null>((resolve) => { const stop = auth.onUser((u) => { stop(); resolve(u); }); });
  if (!user) return;
  const db = createDb();
  const stores = createStores();
  const transport = createTransport();
  patchStore(stores.status, { onDevice: await transport.onDeviceAvailable().catch(() => false) });
  const id = await deviceId.get();
  const stops = [startLive(db, user.uid, stores), startWorker(db, user.uid, id, stores, transport)];
  await new Promise((r) => setTimeout(r, ms));
  stops.forEach((s) => s());
}
