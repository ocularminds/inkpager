import { remindersBetween } from '@inkpager/core';
import { firePageForReminder, type Db } from '@inkpager/core/store';
import type { Stores } from './model';

/**
 * In-app reminder firing while the app is open: creates the deterministic page doc once across
 * devices. (Native OS-scheduled alarms arrive in M3 via modules/pager.) Returns a stop function.
 */
export function startReminders(db: Db, uid: string, stores: Stores): () => void {
  let last = Date.now();
  const t = setInterval(() => {
    const now = Date.now();
    for (const fire of remindersBetween(stores.data.get().entries, last, now)) {
      void firePageForReminder(db, uid, fire).catch(() => {}); // offline: transaction fails; retried on next open
    }
    last = now;
  }, 10_000);
  return () => clearInterval(t);
}
