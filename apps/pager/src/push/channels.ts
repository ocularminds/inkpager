import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/** Android channels encode the pager feel: P5 long-long-long, P4 short-short, everything else silent. */
export const CHANNELS = { urgent: 'pager.p5', soon: 'pager.p4', silent: 'pager.silent', status: 'pager.status' } as const;

export async function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const pub = Notifications.AndroidNotificationVisibility.PUBLIC;
  await Notifications.setNotificationChannelAsync(CHANNELS.urgent, {
    name: 'Pager · NOW (P5)', importance: Notifications.AndroidImportance.MAX, vibrationPattern: [0, 600, 200, 600, 200, 600],
    lockscreenVisibility: pub, enableVibrate: true,
  });
  await Notifications.setNotificationChannelAsync(CHANNELS.soon, {
    name: 'Pager · SOON (P4)', importance: Notifications.AndroidImportance.HIGH, vibrationPattern: [0, 150, 100, 150],
    lockscreenVisibility: pub, enableVibrate: true,
  });
  await Notifications.setNotificationChannelAsync(CHANNELS.silent, {
    name: 'Pager · stored', importance: Notifications.AndroidImportance.LOW, vibrationPattern: null, enableVibrate: false, sound: null,
  });
  await Notifications.setNotificationChannelAsync(CHANNELS.status, {
    name: 'Pager · status line', importance: Notifications.AndroidImportance.MIN, vibrationPattern: null, enableVibrate: false,
    sound: null, showBadge: false, lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
  });
}

export const channelFor = (priority: number) => (priority >= 5 ? CHANNELS.urgent : priority === 4 ? CHANNELS.soon : CHANNELS.silent);
