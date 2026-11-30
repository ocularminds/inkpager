import { remindersBetween } from '@inkpager/core';
import { firePageForReminder, type Db } from '@inkpager/core/store';
import { syncOsReminders } from '../reminders/os';
import type { Stores } from './model';

/** Reminders that fired while the app was closed still get their page on next start (pages are idempotent). */
const LOOKBACK_MS = 12 * 3600_000;

/**
 * Reminders: (1) OS-scheduled notifications on native (fire with the app closed), re-synced when entries change;
 * (2) while the app runs, create the deterministic page doc once across devices. Returns a stop function.
 */
export function startReminders(db: Db, uid: string, stores: Stores): () => void {
  let last = Date.now() - LOOKBACK_MS;
  const tick = () => {
    const now = Date.now();
    for (const fire of remindersBetween(stores.data.get().entries, last, now)) {
      void firePageForReminder(db, uid, fire).catch(() => {}); // offline: retried on a later tick/start
    }
    last = now;
  };
  const interval = setInterval(tick, 10_000);
  let debounce: ReturnType<typeof setTimeout> | undefined;
  let prev = stores.data.get().entries;
  const unsub = stores.data.subscribe(() => {
    const entries = stores.data.get().entries;
    if (entries === prev) return;
    prev = entries;
    clearTimeout(debounce);
    debounce = setTimeout(() => void syncOsReminders(entries).catch((e) => console.warn('[inkpager] reminders', e)), 1_000);
  });
  return () => { clearInterval(interval); clearTimeout(debounce); unsub(); };
}
