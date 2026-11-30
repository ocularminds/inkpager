import {
  collection, doc, getDoc, limit, onSnapshot, orderBy, query, runTransaction, setDoc, Timestamp, updateDoc, where,
  type DocumentReference, type Firestore, type Query,
} from '@react-native-firebase/firestore';
import type { DocSnap, FirestoreKit, QuerySnap, Tx } from '@inkpager/core/store';

type Fs = Firestore;
const META = { includeMetadataChanges: true } as const;

/**
 * FirestoreKit backed by React Native Firebase (native iOS/Android SDKs, on-disk offline persistence).
 * Mirrors packages/core/src/firebase/kit.ts (web SDK); both satisfy the same port.
 */
export const nativeKit: FirestoreKit = {
  doc: (db, path) => doc(db as Fs, path),
  newId: (db, path) => doc(collection(db as Fs, path)).id,
  query: (db, path, ...c) => query(collection(db as Fs, path), ...(c as Parameters<typeof query>[1][])),
  where: (f, op, v) => where(f, op, v),
  limit: (n) => limit(n),
  orderBy: (f, d) => orderBy(f, d),
  watchQuery: (q, next, error) => onSnapshot(q as Query, META, (s) => next(s as unknown as QuerySnap), error),
  watchDoc: (ref, next, error) => onSnapshot(ref as DocumentReference, META, (s) => next(s as unknown as DocSnap), error),
  getDoc: async (ref) => (await getDoc(ref as DocumentReference)) as unknown as DocSnap,
  setDoc: (ref, data, merge) => setDoc(ref as DocumentReference, data, { merge: Boolean(merge) }),
  updateDoc: (ref, data) => updateDoc(ref as DocumentReference, data),
  runTransaction: (db, fn) => runTransaction(db as Fs, (tx) => fn(tx as unknown as Tx)),
  timestamp: (ms) => Timestamp.fromMillis(ms),
};
