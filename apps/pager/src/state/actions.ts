import type { Contact, Entry, Page, Priority, Rule, Settings, SignalSource } from '@inkpager/core';
import {
  deleteContact, deleteRule, saveContact, saveRule, type ContactInput, type RuleInput,
  ackPage, captureEntry, createSignal, pageFeedback, patch, saveSettings, setEntryStatus, snoozePage, type Db,
} from '@inkpager/core/store';
import type { Stores } from './model';

export interface Actions {
  capture(text: string): void;
  setEntryStatus(id: string, status: Entry['status']): void;
  ack(pageId: string): void;
  snooze(pageId: string, minutes: number): void;
  feedback(pageId: string, f: NonNullable<Page['feedback']>): void;
  saveSettings(s: Settings): void;
  setBuzzAt(p: Priority | null): void;
  testSignal(a: { source: SignalSource; title: string; text: string; sender?: string; app?: string }): void;
  saveRule(input: RuleInput, existing?: Rule): void;
  deleteRule(id: string): void;
  saveContact(input: ContactInput, existing?: Contact): void;
  deleteContact(id: string): void;
}

/** User intents → offline-safe Firestore writes (all via packages/core). */
export function createActions(db: Db, uid: string, deviceId: string, stores: Stores): Actions {
  const warn = (e: unknown) => console.warn('[inkpager] action', e);
  return {
    capture: (text) => {
      const d = stores.data.get();
      captureEntry(db, uid, { text, deviceId, settings: d.settings, contacts: d.contacts.map((c) => ({ id: c.id, name: c.name, aliases: c.aliases })) });
    },
    setEntryStatus: (id, s) => void setEntryStatus(db, uid, id, s).catch(warn),
    ack: (id) => void ackPage(db, uid, id, deviceId).catch(warn),
    snooze: (id, minutes) => void snoozePage(db, uid, id, Date.now() + minutes * 60_000).catch(warn),
    feedback: (id, f) => void pageFeedback(db, uid, id, f).catch(warn),
    saveSettings: (s) => void saveSettings(db, uid, s).catch(warn),
    setBuzzAt: (p) => void patch(db, uid, 'devices', deviceId, { buzzAt: p }).catch(warn),
    testSignal: (a) => { createSignal(db, uid, { ...a, deviceId, threadKey: `${a.source}:${a.sender ?? a.title}` }); },
    saveRule: (input, existing) => { saveRule(db, uid, input, existing); },
    deleteRule: (id) => void deleteRule(db, uid, id).catch(warn),
    saveContact: (input, existing) => { saveContact(db, uid, input, existing); },
    deleteContact: (id) => void deleteContact(db, uid, id).catch(warn),
  };
}
