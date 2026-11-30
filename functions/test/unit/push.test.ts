import { expect, it } from 'vitest';
import { buildMulticast } from '../../src/push.js';

it('buzzing pages: Android data-only high priority; iOS visible time-sensitive alert', () => {
  const m = buildMulticast(['t'], { type: 'page', pageId: 'p1', headline: 'Dana: prod down', priority: '5', buzz: '1' });
  expect(m.android).toMatchObject({ priority: 'high', collapseKey: 'p1' });
  expect(m.apns?.headers).toMatchObject({ 'apns-push-type': 'alert', 'apns-priority': '10', 'apns-collapse-id': 'p1' });
  expect(m.apns?.payload?.aps).toMatchObject({ alert: { title: 'P5 Dana: prod down', body: 'NOW' }, 'interruption-level': 'time-sensitive' });
});

it('work, ack and quiet pages are background pushes on iOS', () => {
  const cases: Record<string, string>[] = [{ type: 'work', coll: 'signals', id: 's1' }, { type: 'ack', pageId: 'p1' }, { type: 'page', pageId: 'p2', priority: '3', buzz: '0' }];
  for (const data of cases) {
    const m = buildMulticast(['t'], data);
    expect(m.apns?.headers).toMatchObject({ 'apns-push-type': 'background', 'apns-priority': '5' });
    expect(m.apns?.payload?.aps).toEqual({ contentAvailable: true });
  }
  expect(buildMulticast(['t'], { type: 'work', coll: 'signals', id: 's1' }).android?.ttl).toBe(60_000);
});
