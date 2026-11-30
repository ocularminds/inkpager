import { expect, it } from 'vitest';
import { isVisible, urgentCount, visiblePages } from '../src/index.js';

const NOW = 1_000_000;
const p = (o: object) => ({ state: 'delivered' as const, snoozeUntil: null, deliverAt: NOW - 1, priority: 4 as const, createdAt: 0, ...o });

it('visibility rules', () => {
  expect(isVisible(p({}), NOW)).toBe(true);
  expect(isVisible(p({ priority: 2 }), NOW)).toBe(false);              // P≤2 waits for the digest
  expect(isVisible(p({ deliverAt: NOW + 1 }), NOW)).toBe(false);       // not yet due
  expect(isVisible(p({ state: 'acked' }), NOW)).toBe(false);
  expect(isVisible(p({ state: 'snoozed', snoozeUntil: NOW + 5 }), NOW)).toBe(false);
  expect(isVisible(p({ state: 'snoozed', snoozeUntil: NOW - 5 }), NOW)).toBe(true);
});

it('orders by priority then recency; counts urgent', () => {
  const list = [p({ priority: 3, createdAt: 9 }), p({ priority: 5, createdAt: 1 }), p({ priority: 4, createdAt: 5 }), p({ priority: 4, createdAt: 7 })];
  expect(visiblePages(list, NOW).map((x) => `${x.priority}:${x.createdAt}`)).toEqual(['5:1', '4:7', '4:5', '3:9']);
  expect(urgentCount(list, NOW)).toBe(3);
  expect(urgentCount(list, NOW, 5)).toBe(1);
});
