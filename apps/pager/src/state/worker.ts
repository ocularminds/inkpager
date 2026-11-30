import { fleetHasOnDevice, startOfLocalDay, type AiTransport } from '@inkpager/core';
import { startAiWorker, type Db } from '@inkpager/core/store';
import { createEngine } from '../ai/engine';
import { patchStore, type Stores } from './model';

/**
 * Foreground AI worker: Firebase AI Logic hybrid (on-device first) via the platform transport,
 * capability-aware leases, privacy rule (cloud only for own captures). Returns a stop function.
 */
export function startWorker(db: Db, uid: string, deviceId: string, stores: Stores, transport?: AiTransport): () => void {
  const { engine } = createEngine(undefined, transport);
  const onDevice = stores.status.get().onDevice === true;
  return startAiWorker({
    db, uid, deviceId, engine, onDevice,
    fleetOnDevice: () => fleetHasOnDevice(stores.data.get().devices.filter((d) => d.id !== deviceId), Date.now()),
    context: () => {
      const d = stores.data.get();
      const today = startOfLocalDay(Date.now(), d.settings.tz);
      return {
        settings: d.settings, contacts: d.contacts, rules: d.rules,
        agenda: d.entries.filter((e) => e.start !== undefined && startOfLocalDay(e.start, d.settings.tz) === today),
        feedback: d.feedback.map((p) => `"${p.headline}" was P${p.priority}; user said ${p.feedback === 'should_page' ? 'it should have paged' : 'it should NOT have paged'}`),
      };
    },
    onEvent: (e) => {
      patchStore(stores.status, { ai: e.kind === 'claimed' ? 'AI…' : e.kind === 'failed' ? 'AI!' : '' });
      if (e.kind === 'failed') console.warn('[inkpager] ai', e);
    },
  });
}
