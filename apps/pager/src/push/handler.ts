import { dismissPage, presentPage } from './notify';

export type PushData = Record<string, string | object | undefined>;

/**
 * One handler for FCM data messages, foreground and background (server contract: functions/src/push.ts):
 *  page {pageId, headline, priority, buzz}: buzz='1' → notify on the priority channel
 *  ack  {pageId}: dismiss everywhere
 *  work {coll, id}: an AI item is waiting; `onWork` runs the worker (headless in background)
 */
export async function handlePush(data: PushData | undefined, onWork: () => Promise<void>): Promise<void> {
  const d = (data ?? {}) as Record<string, string | undefined>;
  switch (d.type) {
    case 'page':
      if (d.buzz === '1' && d.pageId) await presentPage({ pageId: d.pageId, headline: d.headline ?? '', priority: Number(d.priority ?? 4) });
      return;
    case 'ack':
      if (d.pageId) await dismissPage(d.pageId);
      return;
    case 'work':
      await onWork();
      return;
  }
}
