import { formatHHMM } from '@inkpager/core';

const dayFmt = new Map<string, Intl.DateTimeFormat>();

/** "MON 30 NOV" in the user's zone. */
export function dayLabel(ms: number, tz: string): string {
  let f = dayFmt.get(tz);
  if (!f) { f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: '2-digit', month: 'short' }); dayFmt.set(tz, f); }
  return f.format(ms).toUpperCase().replace(',', '');
}

export const hhmm = formatHHMM;

/** Fixed-width column helper for the character grid. */
export function pad(s: string, n: number): string {
  const a = Array.from(s);
  return a.length >= n ? a.slice(0, n).join('') : s + ' '.repeat(n - a.length);
}

export function ago(ms: number, now: number): string {
  const m = Math.max(0, Math.round((now - ms) / 60000));
  return m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`;
}
