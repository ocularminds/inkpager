import { useSyncExternalStore } from 'react';

/**
 * Minimal observable value. Separate stores for slow data (agenda, settings) and fast data (pages)
 * keep ticker updates from re-rendering the agenda region (e-ink partial-refresh discipline).
 */
export class Store<T> {
  private listeners = new Set<() => void>();
  constructor(private value: T) {}
  get = (): T => this.value;
  set = (next: T): void => {
    if (Object.is(next, this.value)) return;
    this.value = next;
    this.listeners.forEach((l) => l());
  };
  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
