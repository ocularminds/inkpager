import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { visiblePages, type Page } from '@inkpager/core';
import { CHANNELS } from '../push/channels';

const ID = 'pager.status';
let last = '';

/**
 * Android ongoing "pager status line": the top visible page and how many are stored, silent and sticky.
 * Re-posted only when the text changes (no needless e-ink redraws). Content is private on secured lock screens.
 */
export async function showStatus(pages: Page[]): Promise<void> {
  if (Platform.OS !== 'android') return;
  const visible = visiblePages(pages, Date.now());
  const top = visible[0];
  const title = top ? `▶${top.priority} ${top.headline}` : 'NO NEW MSGS';
  const body = `${visible.length} stored`;
  if (`${title}|${body}` === last) return;
  last = `${title}|${body}`;
  await Notifications.scheduleNotificationAsync({
    identifier: ID,
    content: { title, body, sticky: true, autoDismiss: false, data: top ? { pageId: top.id } : {} },
    trigger: { channelId: CHANNELS.status },
  });
}

export async function clearStatus(): Promise<void> {
  last = '';
  await Notifications.dismissNotificationAsync(ID).catch(() => {});
}
