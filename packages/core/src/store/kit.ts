/**
 * Minimal Firestore surface used by InkPager. Both the web SDK (firebase/firestore) and
 * React Native Firebase (@react-native-firebase/firestore modular API) satisfy it through a
 * thin adapter, so repositories, actions and the lease worker are written once.
 */
export type WhereOp = '==' | 'in' | '>=' | '<=' | '<' | '>';
export type Data = Record<string, unknown>;

export interface DocSnap {
  readonly id: string;
  exists(): boolean;
  data(): Data | undefined;
  get(field: string): unknown;
  readonly metadata: { readonly hasPendingWrites: boolean; readonly fromCache: boolean };
}

export interface DocChange { readonly type: 'added' | 'modified' | 'removed'; readonly doc: DocSnap }

export interface QuerySnap {
  readonly docs: DocSnap[];
  readonly metadata: { readonly hasPendingWrites: boolean; readonly fromCache: boolean };
  docChanges(options?: { includeMetadataChanges?: boolean }): DocChange[];
}

export interface Tx {
  get(ref: unknown): Promise<DocSnap>;
  set(ref: unknown, data: Data): unknown;
  update(ref: unknown, data: Data): unknown;
}

export type Unsubscribe = () => void;

export interface FirestoreKit {
  /** Reference to the document at `path` (slash-separated). */
  doc(db: unknown, path: string): unknown;
  /** A fresh auto-id for a document in collection `path`. */
  newId(db: unknown, path: string): string;
  query(db: unknown, path: string, ...constraints: unknown[]): unknown;
  where(field: string, op: WhereOp, value: unknown): unknown;
  limit(n: number): unknown;
  orderBy(field: string, dir: 'asc' | 'desc'): unknown;
  watchQuery(q: unknown, next: (s: QuerySnap) => void, error?: (e: Error) => void): Unsubscribe;
  watchDoc(ref: unknown, next: (s: DocSnap) => void, error?: (e: Error) => void): Unsubscribe;
  getDoc(ref: unknown): Promise<DocSnap>;
  setDoc(ref: unknown, data: Data, merge?: boolean): Promise<void>;
  updateDoc(ref: unknown, data: Data): Promise<void>;
  runTransaction<T>(db: unknown, fn: (tx: Tx) => Promise<T>): Promise<T>;
  /** SDK Timestamp for TTL fields. */
  timestamp(ms: number): unknown;
}

/** A Firestore instance plus the adapter that knows how to drive it. */
export interface Db { readonly kit: FirestoreKit; readonly fs: unknown }
