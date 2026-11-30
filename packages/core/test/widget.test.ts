import { expect, it } from 'vitest';
import { pendingAi, widgetSnapshot, type Entry, type Page } from '../src/index.js';

const NOW = Date.parse('2026-11-30T10:00:00Z');
const page = (o: Partial<Page>): Page => ({
  id: 'p', createdAt: NOW - 1000, updatedAt: 0, rev: 0, headline: 'h', priority: 4, reason: 'r', sourceRef: { coll: 'signals', id: 's' },
  idempotencyKey: 'p', state: 'delivered', deliverAt: NOW - 1000, count: 1, adjustments: [], triage: { by: 'ai' }, ...o,
});
const entry = (o: Partial<Entry>): Entry => ({
  id: Math.random().toString(36), createdAt: 0, updatedAt: 0, rev: 0, kind: 'event', title: 't', tz: 'UTC', remindAt: [], status: 'open',
  contactIds: [], contactNames: [], source: { kind: 'capture' }, userEdited: [], headline: 'h', priority: 3, ai: pendingAi('parseCapture'), ...o,
});

it('summarises the pager for widgets', () => {
  const s = widgetSnapshot(
    [page({ id: 'a', priority: 5, headline: 'Dana: prod down' }), page({ id: 'b', priority: 3 }), page({ id: 'c', priority: 2 })],
    [entry({ headline: 'Standup', start: NOW + 3600_000, end: NOW + 4500_000 }), entry({ headline: 'Earlier', start: NOW - 7200_000, end: NOW - 3600_000 }),
      entry({ kind: 'task', headline: 'Due today', due: NOW }), entry({ kind: 'task', headline: 'Someday' })],
    NOW, 'UTC');
  expect(s).toMatchObject({ v: 1, ticker: '▶5 Dana: prod down', urgent: true, stored: 2, agenda: ['11:00 Standup'], tasksDue: 1 });
});

it('quiet pager', () => {
  expect(widgetSnapshot([], [], NOW, 'UTC')).toMatchObject({ ticker: 'NO NEW MSGS', urgent: false, stored: 0, agenda: [], tasksDue: 0 });
});
