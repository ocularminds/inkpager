import type { MulticastMessage } from 'firebase-admin/messaging';

/**
 * FCM message shape per type (client contract: apps/pager/src/push/handler.ts).
 * Android: data-only, high priority → the app's handler picks the vibration channel (even when killed).
 * iOS: a buzzing `page` must carry a visible alert (iOS won't run JS for data in the background);
 * `work`/`ack`/quiet pages are background (content-available) pushes.
 */
export function buildMulticast(tokens: string[], data: Record<string, string>): MulticastMessage {
  const alert = data.type === 'page' && data.buzz === '1';
  const p = Number(data.priority ?? 0);
  return {
    tokens,
    data,
    android: { priority: 'high', ttl: data.type === 'work' ? 60_000 : 3_600_000, ...(data.pageId ? { collapseKey: data.pageId } : {}) },
    apns: alert
      ? {
          headers: { 'apns-priority': '10', 'apns-push-type': 'alert', ...(data.pageId ? { 'apns-collapse-id': data.pageId } : {}) },
          payload: { aps: { alert: { title: `P${p} ${data.headline ?? ''}`, body: p >= 5 ? 'NOW' : 'SOON' }, sound: 'default', 'thread-id': 'pager', 'interruption-level': p >= 5 ? 'time-sensitive' : 'active' } },
        }
      : { headers: { 'apns-priority': '5', 'apns-push-type': 'background' }, payload: { aps: { contentAvailable: true } } },
  };
}
