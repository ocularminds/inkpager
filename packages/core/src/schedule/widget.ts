import type { Entry } from '../model/entry.js';
import type { Page } from '../model/page.js';
import { visiblePages } from '../policy/visibility.js';
import { formatHHMM, startOfLocalDay } from '../time/zoned.js';
import { agendaBetween, openTasks } from './agenda.js';

/** What home-screen widgets render (Android RemoteViews, iOS WidgetKit). Plain JSON, versioned. */
export interface WidgetSnapshot {
  v: 1;
  updatedAt: number;
  /** Ticker line, e.g. "▶5 Dana: prod down" or "NO NEW MSGS". */
  ticker: string;
  urgent: boolean;
  stored: number;
  /** Up to three upcoming items today, "HH:MM headline". */
  agenda: string[];
  tasksDue: number;
}

export function widgetSnapshot(pages: Page[], entries: Entry[], now: number, tz: string): WidgetSnapshot {
  const visible = visiblePages(pages, now);
  const top = visible[0];
  const day0 = startOfLocalDay(now, tz);
  const upcoming = agendaBetween(entries, now, day0 + 86_400_000).slice(0, 3);
  return {
    v: 1,
    updatedAt: now,
    ticker: top ? `▶${top.priority} ${top.headline}` : 'NO NEW MSGS',
    urgent: top?.priority === 5,
    stored: visible.length,
    agenda: upcoming.map((e) => `${e.allDay ? 'ALL DAY' : formatHHMM(e.start!, tz)} ${e.headline}`),
    tasksDue: openTasks(entries).filter((t) => t.due !== undefined && t.due < day0 + 86_400_000).length,
  };
}
