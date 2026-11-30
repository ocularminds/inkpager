import type { Db } from './kit.js';

const TTL_MS = 7 * 24 * 3600_000;

/** Beta diagnostics: users/{uid}/diagnostics/{auto} (create-only for clients, 7-day TTL). Never throws. */
export function reportDiagnostic(db: Db, uid: string, d: { platform: string; message: string; stack?: string; context?: string }): void {
  const path = `users/${uid}/diagnostics`;
  const id = db.kit.newId(db.fs, path);
  void db.kit.setDoc(db.kit.doc(db.fs, `${path}/${id}`), {
    at: Date.now(), platform: d.platform, message: d.message.slice(0, 500), stack: (d.stack ?? '').slice(0, 2000),
    context: (d.context ?? '').slice(0, 200), expireAt: db.kit.timestamp(Date.now() + TTL_MS),
  }).catch(() => {});
}
