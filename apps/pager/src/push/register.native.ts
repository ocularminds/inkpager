import { getMessaging, getToken, onMessage, onTokenRefresh, requestPermission } from '@react-native-firebase/messaging';
import * as Notifications from 'expo-notifications';
import { merge, type Db } from '@inkpager/core/store';
import { ensureChannels } from './channels';
import { handlePush } from './handler';
import { configureForeground } from './notify';

/**
 * iOS/Android: permission → channels → FCM token on users/{uid}/devices/{id}.fcmToken (the Functions push to it).
 * Foreground messages are handled here; background ones in background.native.ts. Returns a stop function.
 */
export function startPush(db: Db, uid: string, deviceId: string, _stores?: unknown): () => void {
  const m = getMessaging();
  const save = (fcmToken: string) => void merge(db, uid, 'devices', deviceId, { fcmToken, updatedAt: Date.now() }).catch(() => {});
  configureForeground();
  void (async () => {
    await ensureChannels();
    await Notifications.requestPermissionsAsync().catch(() => null);
    await requestPermission(m).catch(() => null);
    save(await getToken(m));
  })().catch((e) => console.warn('[inkpager] push registration', e));
  const stopRefresh = onTokenRefresh(m, save);
  // Foreground: the live worker already watches pending items, so `work` needs nothing extra.
  const stopMessages = onMessage(m, (msg) => handlePush(msg.data, async () => {}));
  return () => { stopRefresh(); stopMessages(); };
}

/** Native permission is requested at registration; Settings uses this on web only. */
export async function requestWebNotifications(): Promise<string> {
  return 'native';
}
