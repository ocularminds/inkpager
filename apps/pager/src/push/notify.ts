import * as Notifications from 'expo-notifications';
import { channelFor } from './channels';

/** Show a page as a local notification (identifier = pageId so an ACK elsewhere can dismiss it). */
export async function presentPage(p: { pageId: string; headline: string; priority: number }): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: p.pageId,
    content: {
      title: `P${p.priority} ${p.headline}`,
      body: p.priority >= 5 ? 'NOW' : p.priority === 4 ? 'SOON' : '',
      data: { pageId: p.pageId },
      sound: p.priority >= 4 ? 'default' : undefined,
      interruptionLevel: p.priority >= 5 ? 'timeSensitive' : 'active',
    },
    trigger: { channelId: channelFor(p.priority) },
  });
}

export async function dismissPage(pageId: string): Promise<void> {
  await Notifications.dismissNotificationAsync(pageId).catch(() => {});
}

/** Foreground presentation of notifications we schedule. */
export function configureForeground(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}
