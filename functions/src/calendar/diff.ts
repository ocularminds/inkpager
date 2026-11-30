import { formatHHMM, toHeadline } from '@inkpager/core';
import type { Occurrence } from './expand.js';

export interface Known { key: string; title: string; start: number; end: number }

export interface Change {
  kind: 'added' | 'moved' | 'cancelled';
  key: string;
  title: string;
  text: string;
  start: number;
}

const DAY = 86_400_000;

/**
 * What changed for meetings in the next 24 h (only these become gcal_change signals; ADR brief R2).
 * Moves count when either the old or the new start falls in the window.
 */
export function diffCalendar(known: Known[], current: Occurrence[], now: number, tz: string): Change[] {
  const inWindow = (t: number) => t >= now && t < now + DAY;
  const prev = new Map(known.map((k) => [k.key, k]));
  const next = new Map(current.map((o) => [o.key, o]));
  const changes: Change[] = [];
  for (const o of current) {
    const p = prev.get(o.key);
    if (!p) {
      if (inWindow(o.start)) changes.push({ kind: 'added', key: o.key, start: o.start, title: toHeadline(`New: ${o.title} ${formatHHMM(o.start, tz)}`), text: `${o.title} was added at ${formatHHMM(o.start, tz)}` });
    } else if (p.start !== o.start && (inWindow(o.start) || inWindow(p.start))) {
      changes.push({ kind: 'moved', key: o.key, start: o.start, title: toHeadline(`Moved: ${o.title} → ${formatHHMM(o.start, tz)}`), text: `${o.title} moved from ${formatHHMM(p.start, tz)} to ${formatHHMM(o.start, tz)}` });
    }
  }
  for (const p of known) {
    if (!next.has(p.key) && inWindow(p.start)) {
      changes.push({ kind: 'cancelled', key: p.key, start: p.start, title: toHeadline(`Cancelled: ${p.title} ${formatHHMM(p.start, tz)}`), text: `${p.title} at ${formatHHMM(p.start, tz)} was cancelled` });
    }
  }
  return changes.sort((a, b) => a.start - b.start);
}
