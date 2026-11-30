import type { Entry } from '../model/entry.js';
import type { Priority } from '../model/common.js';

export interface ReminderFire {
  entryId: string;
  fireAt: number;
  headline: string;
  priority: Priority;
  /** Same on every device so independently created pages collapse into one doc. */
  key: string;
}

export const reminderKey = (entryId: string, fireAt: number) => `rem_${entryId}_${fireAt}`;

/** All reminder fire times in (from, to], open entries only, sorted. */
export function remindersBetween(entries: Entry[], from: number, to: number): ReminderFire[] {
  const out: ReminderFire[] = [];
  for (const e of entries) {
    if (e.status !== 'open' || e.deletedAt) continue;
    for (const t of e.remindAt) {
      if (t > from && t <= to) out.push({ entryId: e.id, fireAt: t, headline: e.headline, priority: e.priority, key: reminderKey(e.id, t) });
    }
  }
  return out.sort((a, b) => a.fireAt - b.fireAt);
}

export function nextReminder(entries: Entry[], after: number): ReminderFire | null {
  return remindersBetween(entries, after, Number.MAX_SAFE_INTEGER)[0] ?? null;
}
