import type { Entry } from '../model/entry.js';

/** Timed events/reminders overlapping [from, to), by start time. */
export function agendaBetween(entries: Entry[], from: number, to: number): Entry[] {
  return entries
    .filter((e) => (e.kind === 'event' || e.kind === 'reminder') && e.status === 'open' && e.start !== undefined && e.start < to && (e.end ?? e.start) >= from)
    .sort((a, b) => a.start! - b.start!);
}

/** Open tasks: dated first (soonest), then by priority. */
export function openTasks(entries: Entry[]): Entry[] {
  return entries
    .filter((e) => e.kind === 'task' && e.status === 'open')
    .sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity) || b.priority - a.priority);
}
