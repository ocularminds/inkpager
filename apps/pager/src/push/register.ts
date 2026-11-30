import type { Page, Priority } from '@inkpager/core';
import type { Db } from '@inkpager/core/store';
import type { Stores } from '../state/model';

/**
 * Web: no FCM in v1. While the tab is open, newly arrived pages at or above this device's buzz threshold raise a
 * browser notification (permission is requested from Settings, never on load). Native: register.native.ts.
 */
export function startPush(_db: Db, _uid: string, deviceId: string, stores?: Stores): () => void {
  if (!stores || typeof Notification === 'undefined') return () => {};
  let seen: Set<string> | null = null;
  return stores.pages.subscribe(() => {
    const pages = stores.pages.get();
    if (seen === null) { seen = new Set(pages.map((p) => p.id)); return; } // don't notify for the backlog
    const buzzAt = (stores.data.get().devices.find((d) => d.id === deviceId)?.buzzAt ?? 5) as Priority | null;
    for (const p of pages) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      if (buzzAt !== null && p.priority >= buzzAt && p.deliverAt <= Date.now()) notify(p);
    }
  });
}

function notify(p: Page): void {
  if (Notification.permission !== 'granted') return;
  new Notification(`P${p.priority} ${p.headline}`, { tag: p.id, requireInteraction: p.priority === 5, silent: p.priority < 4 });
}

/** Called from Settings (user gesture). */
export async function requestWebNotifications(): Promise<string> {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.requestPermission();
}
