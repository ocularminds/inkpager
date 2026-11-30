import {
  collection, doc, getDoc, limit, onSnapshot, orderBy, query, runTransaction, setDoc, Timestamp, updateDoc, where,
  type DocumentReference, type Firestore, type Query, type QueryConstraint,
} from 'firebase/firestore';
import type { Db, DocSnap, FirestoreKit, QuerySnap, Tx } from '../store/kit.js';

const META = { includeMetadataChanges: true } as const;

/** FirestoreKit backed by the web SDK (browsers, Chrome extension, Node tests). */
export const webKit: FirestoreKit = {
  doc: (db, path) => doc(db as Firestore, path),
  newId: (db, path) => doc(collection(db as Firestore, path)).id,
  query: (db, path, ...c) => query(collection(db as Firestore, path), ...(c as QueryConstraint[])),
  where: (f, op, v) => where(f, op, v),
  limit: (n) => limit(n),
  orderBy: (f, d) => orderBy(f, d),
  watchQuery: (q, next, error) => onSnapshot(q as Query, META, (s) => next(s as unknown as QuerySnap), error),
  watchDoc: (ref, next, error) => onSnapshot(ref as DocumentReference, META, (s) => next(s as unknown as DocSnap), error),
  getDoc: async (ref) => (await getDoc(ref as DocumentReference)) as unknown as DocSnap,
  setDoc: (ref, data, merge) => setDoc(ref as DocumentReference, data, { merge: Boolean(merge) }),
  updateDoc: (ref, data) => updateDoc(ref as DocumentReference, data),
  runTransaction: (db, fn) => runTransaction(db as Firestore, (tx) => fn(tx as unknown as Tx)),
  timestamp: (ms) => Timestamp.fromMillis(ms),
};

export const webDb = (fs: Firestore): Db => ({ kit: webKit, fs });
