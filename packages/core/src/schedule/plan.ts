import type { Entry } from '../model/entry.js';
import { remindersBetween, type ReminderFire } from './reminders.js';

export const REMINDER_HORIZON_MS = 48 * 3600_000;
/** Platform caps (iOS keeps at most 64 pending local notifications); stay well below. */
export const MAX_SCHEDULED = 48;

export interface Scheduled { id: string; fireAt: number }
export interface SchedulePlan { schedule: ReminderFire[]; cancel: string[] }

/**
 * Reconcile OS-scheduled reminder notifications with the entries: schedule what's due in the next 48 h and not
 * yet scheduled (or scheduled for another time), cancel what is no longer wanted. Ids are the deterministic
 * reminder keys, so the page created when it fires collapses across devices.
 */
export function planReminders(entries: Entry[], scheduled: Scheduled[], now: number, horizon = REMINDER_HORIZON_MS): SchedulePlan {
  const wanted = remindersBetween(entries, now, now + horizon).slice(0, MAX_SCHEDULED);
  const wantedById = new Map(wanted.map((w) => [w.key, w]));
  const have = new Map(scheduled.filter((s) => s.id.startsWith('rem_')).map((s) => [s.id, s]));
  return {
    schedule: wanted.filter((w) => have.get(w.key)?.fireAt !== w.fireAt),
    cancel: [...have.keys()].filter((id) => !wantedById.has(id)),
  };
}
