import type { Page } from '../model/page.js';

/** Is the page live on the pager right now? (ticker, badge, widget all use this). */
export function isVisible(p: Pick<Page, 'state' | 'snoozeUntil' | 'deliverAt' | 'priority'>, now: number): boolean {
  const active = p.state === 'new' || p.state === 'delivered' || (p.state === 'snoozed' && (p.snoozeUntil ?? 0) <= now);
  return active && p.deliverAt <= now && p.priority >= 3;
}

/** Visible pages, most urgent first, then newest. */
export function visiblePages<T extends Pick<Page, 'state' | 'snoozeUntil' | 'deliverAt' | 'priority' | 'createdAt'>>(pages: T[], now: number): T[] {
  return pages.filter((p) => isVisible(p, now)).sort((a, b) => b.priority - a.priority || b.createdAt - a.createdAt);
}

/** Count of unacked pages at or above a priority (extension badge, widget). */
export function urgentCount(pages: Parameters<typeof isVisible>[0][], now: number, min: 4 | 5 = 4): number {
  return pages.filter((p) => isVisible(p, now) && p.priority >= min).length;
}
