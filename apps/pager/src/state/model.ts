import { defaultSettings, type Contact, type Device, type Entry, type Feed, type Page, type Rule, type Settings } from '@inkpager/core';
import { Store } from './store';

/** Slow-changing data (agenda, tasks, settings, fleet). */
export interface Data {
  settings: Settings;
  entries: Entry[];
  contacts: Contact[];
  rules: Rule[];
  devices: Device[];
  feedback: Page[];
  feeds: Feed[];
  pendingWrites: boolean;
}

/** Status line: sync and where inference runs. */
export interface Status { online: boolean; onDevice: boolean | null; ai: '' | 'AI…' | 'AI!' }

export interface Stores {
  data: Store<Data>;
  /** Fast-changing, isolated for the ticker. */
  pages: Store<Page[]>;
  status: Store<Status>;
}

export const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

export function createStores(): Stores {
  return {
    data: new Store<Data>({ settings: defaultSettings(localTz), entries: [], contacts: [], rules: [], devices: [], feedback: [], feeds: [], pendingWrites: false }),
    pages: new Store<Page[]>([]),
    status: new Store<Status>({ online: true, onDevice: null, ai: '' }),
  };
}

export function patchStore<T extends object>(s: Store<T>, p: Partial<T>): void {
  s.set({ ...s.get(), ...p });
}
