import { expect, it } from 'vitest';
import { pendingAi, remindersBetween, nextReminder, type Entry } from '../src/index.js';
import { NOW } from './fixtures.js';

const e = (id: string, remindAt: number[], status: Entry['status'] = 'open'): Entry => ({
  id, createdAt: 0, updatedAt: 0, rev: 0, kind: 'reminder', title: id, tz: 'UTC', remindAt, status,
  contactIds: [], contactNames: [], source: { kind: 'capture' }, userEdited: [], headline: id, priority: 4, ai: pendingAi('parseCapture'),
});

it('collects open reminders in window, sorted, with stable keys', () => {
  const list = [e('a', [NOW + 2000, NOW + 99_000]), e('b', [NOW + 1000]), e('c', [NOW + 500], 'done'), e('d', [NOW])];
  const r = remindersBetween(list, NOW, NOW + 60_000);
  expect(r.map((x) => x.entryId)).toEqual(['b', 'a']);
  expect(r[0]!.key).toBe(`rem_b_${NOW + 1000}`);
  expect(nextReminder(list, NOW + 3000)?.entryId).toBe('a');
});
