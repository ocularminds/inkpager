import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { pendingAi, type SignalSource } from '@inkpager/core';

const SIGNAL_TTL_MS = 7 * 24 * 3600_000;

export interface NewSignal { source: SignalSource; title: string; text: string; sender?: string; app?: string; threadKey?: string }

/** Server-side signal creation (feeds). Same shape clients write; the signal state machine takes it from here. */
export async function addSignal(db: Firestore, uid: string, s: NewSignal, now = Date.now()): Promise<string> {
  const ref = db.collection(`users/${uid}/signals`).doc();
  await ref.set({
    createdAt: now, updatedAt: now, rev: 0, deletedAt: null,
    source: s.source, title: s.title.slice(0, 200), text: s.text.slice(0, 500), receivedAt: now,
    ...(s.sender ? { sender: s.sender.slice(0, 200) } : {}), ...(s.app ? { app: s.app } : {}), ...(s.threadKey ? { threadKey: s.threadKey } : {}),
    ai: pendingAi('triageSignal'), expireAt: Timestamp.fromMillis(now + SIGNAL_TTL_MS),
  });
  return ref.id;
}
