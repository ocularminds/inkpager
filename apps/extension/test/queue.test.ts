import { describe, expect, it } from 'vitest';
import { badgeText } from '../src/badge';
import { drain, enqueue, type KeyValue } from '../src/queue';

class Mem implements KeyValue {
  data: Record<string, unknown> = {};
  async get(key: string) { return { [key]: this.data[key] }; }
  async set(items: Record<string, unknown>) { Object.assign(this.data, items); }
}

describe('capture queue', () => {
  it('enqueues cleaned text, drains once, ignores blanks, caps size', async () => {
    const m = new Mem();
    expect(await enqueue(m, '  Dentist   next Friday 10am ', 1)).toBe(1);
    expect(await enqueue(m, '   ', 2)).toBe(1);
    expect(await drain(m)).toEqual([{ text: 'Dentist next Friday 10am', at: 1 }]);
    expect(await drain(m)).toEqual([]);
    for (let i = 0; i < 60; i++) await enqueue(m, `t${i}`, i);
    const q = await drain(m);
    expect(q).toHaveLength(50);
    expect(q[0]!.text).toBe('t10');
  });
});

it('badge text', () => {
  expect([0, 1, 9, 10, 42].map(badgeText)).toEqual(['', '1', '9', '9+', '9+']);
});
