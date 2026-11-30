import { afterEach, expect, it } from 'vitest';
import { downloadNano, nanoStatus } from '../src/firebase/nano.js';

const g = globalThis as { LanguageModel?: unknown };
afterEach(() => { delete g.LanguageModel; });

it('reports unavailable without the Prompt API, for unknown values, and when availability() hangs', async () => {
  expect(await nanoStatus()).toBe('unavailable');
  g.LanguageModel = { availability: async () => 'after-download' };
  expect(await nanoStatus()).toBe('unavailable');
  g.LanguageModel = { availability: () => new Promise(() => {}) };
  expect(await nanoStatus(10)).toBe('unavailable');
});

it('passes through known states', async () => {
  for (const s of ['available', 'downloadable', 'downloading', 'unavailable']) {
    g.LanguageModel = { availability: async () => s };
    expect(await nanoStatus()).toBe(s);
  }
});

it('downloads through create() with progress and releases the session', async () => {
  let destroyed = false;
  g.LanguageModel = {
    async create(o: { monitor(m: EventTarget): void }) {
      const m = new EventTarget();
      o.monitor(m);
      for (const loaded of [0.5, 1]) m.dispatchEvent(Object.assign(new Event('downloadprogress'), { loaded }));
      return { destroy: () => { destroyed = true; } };
    },
  };
  const seen: number[] = [];
  expect(await downloadNano((f) => seen.push(f))).toBe(true);
  expect(seen).toEqual([0.5, 1]);
  expect(destroyed).toBe(true);
  g.LanguageModel = { create: async () => { throw new Error('NotAllowedError'); } };
  expect(await downloadNano()).toBe(false);
});
