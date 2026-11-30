import type { Db } from '@inkpager/core/store';

/** Web: no push in v1 (the PWA updates through live listeners). Native: register.native.ts. */
export function startPush(_db: Db, _uid: string, _deviceId: string): () => void {
  return () => {};
}
