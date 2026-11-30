import { expect, it } from 'vitest';
import { pendingAi, planReminders, reminderKey, type Entry } from '../src/index.js';

const NOW = 1_000_000_000;
const H = 3600_000;
const e = (id: string, remindAt: number[], o: Partial<Entry> = {}): Entry => ({
  id, createdAt: 0, updatedAt: 0, rev: 0, kind: 'reminder', title: id, tz: 'UTC', remindAt, status: 'open', contactIds: [],
  contactNames: [], source: { kind: 'capture' }, userEdited: [], headline: id, priority: 4, ai: pendingAi('parseCapture'), ...o,
});

it('schedules new reminders in the 48 h horizon and leaves matching ones alone', () => {
  const entries = [e('a', [NOW + H]), e('b', [NOW + 2 * H]), e('far', [NOW + 72 * H]), e('past', [NOW - H])];
  const plan = planReminders(entries, [{ id: reminderKey('a', NOW + H), fireAt: NOW + H }], NOW);
  expect(plan.schedule.map((s) => s.entryId)).toEqual(['b']);
  expect(plan.cancel).toEqual([]);
});

it('cancels reminders that were completed, deleted or moved; reschedules moved ones', () => {
  const scheduled = [
    { id: reminderKey('done', NOW + H), fireAt: NOW + H },
    { id: reminderKey('moved', NOW + H), fireAt: NOW + H },
    { id: 'other-notification', fireAt: NOW + H },
  ];
  const entries = [e('done', [NOW + H], { status: 'done' }), e('moved', [NOW + 3 * H])];
  const plan = planReminders(entries, scheduled, NOW);
  expect(plan.cancel.sort()).toEqual([reminderKey('done', NOW + H), reminderKey('moved', NOW + H)].sort());
  expect(plan.schedule.map((s) => s.key)).toEqual([reminderKey('moved', NOW + 3 * H)]);
});

it('caps the number of scheduled reminders (iOS limit)', () => {
  const entries = Array.from({ length: 80 }, (_, i) => e(`r${i}`, [NOW + (i + 1) * 60_000]));
  expect(planReminders(entries, [], NOW).schedule).toHaveLength(48);
});
