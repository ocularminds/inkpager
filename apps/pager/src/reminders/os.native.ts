import * as Notifications from 'expo-notifications';
import { planReminders, type Entry } from '@inkpager/core';
import { channelFor } from '../push/channels';

/**
 * Keep OS-scheduled reminder notifications in sync with the entries (next 48 h). They fire with the app closed or
 * offline; Android uses exact alarm-clock delivery so a sleeping e-ink pager still buzzes on time.
 * The notification id is the deterministic reminder key, so tapping opens the page created for it.
 */
export async function syncOsReminders(entries: Entry[]): Promise<void> {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  const scheduled = pending.map((n) => ({ id: n.identifier, fireAt: Number((n.content.data as { fireAt?: number } | null)?.fireAt ?? 0) }));
  const plan = planReminders(entries, scheduled, Date.now());
  await Promise.all(plan.cancel.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
  for (const r of plan.schedule) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.key,
      content: {
        title: `⏰ ${r.headline}`, body: r.priority >= 5 ? 'NOW' : 'Reminder',
        data: { pageId: r.key, entryId: r.entryId, fireAt: r.fireAt },
        sound: r.priority >= 4 ? 'default' : undefined, interruptionLevel: r.priority >= 5 ? 'timeSensitive' : 'active',
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.fireAt, channelId: channelFor(r.priority), delivery: 'alarmClock' },
    });
  }
}
