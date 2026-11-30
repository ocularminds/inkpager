import type { Db } from '@inkpager/core/store';
import { web } from './web';

/** Web (Chrome): Firebase JS SDK with IndexedDB offline cache. Native platforms use db.native.ts. */
export function createDb(): Db {
  return web().db;
}
