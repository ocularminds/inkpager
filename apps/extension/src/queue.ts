/** Minimal storage surface (chrome.storage.local in the extension; a fake in tests). */
export interface KeyValue {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

const KEY = 'inkpager.captureQueue';
const MAX = 50;

/**
 * Captures from the context menu / hotkey wait here until the side panel (which holds the signed-in session and the
 * on-device AI worker) saves them. Survives service-worker restarts and offline use.
 */
export async function enqueue(store: KeyValue, text: string, now = Date.now()): Promise<number> {
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, 2000);
  if (!clean) return (await read(store)).length;
  const q = [...(await read(store)), { text: clean, at: now }].slice(-MAX);
  await store.set({ [KEY]: q });
  return q.length;
}

export async function drain(store: KeyValue): Promise<Array<{ text: string; at: number }>> {
  const q = await read(store);
  if (q.length) await store.set({ [KEY]: [] });
  return q;
}

export const QUEUE_KEY = KEY;

async function read(store: KeyValue): Promise<Array<{ text: string; at: number }>> {
  const v = (await store.get(KEY))[KEY];
  return Array.isArray(v) ? (v as Array<{ text: string; at: number }>) : [];
}
