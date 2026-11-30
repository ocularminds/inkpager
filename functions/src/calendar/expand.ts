import ICAL from 'ical.js';
import { zonedToUtc } from '@inkpager/core';

/** One concrete calendar occurrence (recurrences expanded, exceptions applied). */
export interface Occurrence {
  /** Stable per occurrence: UID for one-off events, UID + original start (RECURRENCE-ID) for recurring ones. */
  key: string;
  uid: string;
  title: string;
  start: number;
  end: number;
  allDay: boolean;
  location?: string;
}

const MAX_PER_EVENT = 400;

/**
 * Expand an iCalendar (RFC 5545) feed into occurrences overlapping [from, to).
 * All-day and floating times are interpreted in the user's zone `tz`; zoned times use the feed's VTIMEZONEs.
 */
export function expandIcs(ics: string, opts: { from: number; to: number; tz: string }): Occurrence[] {
  const root = new ICAL.Component(ICAL.parse(ics));
  for (const vtz of root.getAllSubcomponents('vtimezone')) {
    ICAL.TimezoneService.register(new ICAL.Timezone(vtz));
  }
  const vevents = root.getAllSubcomponents('vevent');
  const exceptions = new Map<string, ICAL.Component[]>();
  for (const v of vevents) {
    if (v.hasProperty('recurrence-id')) {
      const uid = String(v.getFirstPropertyValue('uid'));
      exceptions.set(uid, [...(exceptions.get(uid) ?? []), v]);
    }
  }

  const out: Occurrence[] = [];
  for (const v of vevents) {
    if (v.hasProperty('recurrence-id')) continue; // applied through its master
    const event = new ICAL.Event(v, { exceptions: exceptions.get(String(v.getFirstPropertyValue('uid'))) ?? [], strictExceptions: false });
    if (status(v) === 'CANCELLED') continue;
    if (!event.isRecurring()) {
      push(out, event.uid, event.startDate, event.endDate, null, event.summary, event.location, opts);
      continue;
    }
    const it = event.iterator();
    for (let n = 0, t = it.next(); t && n < MAX_PER_EVENT; n++, t = it.next()) {
      const d = event.getOccurrenceDetails(t);
      if (toMs(d.startDate, opts.tz) >= opts.to) break;
      if (status(d.item.component) === 'CANCELLED') continue;
      push(out, event.uid, d.startDate, d.endDate, d.recurrenceId, d.item.summary, d.item.location, opts);
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

function push(
  out: Occurrence[], uid: string, s: ICAL.Time, e: ICAL.Time | null, rid: ICAL.Time | null, title: string, location: string,
  opts: { from: number; to: number; tz: string },
) {
  const start = toMs(s, opts.tz);
  const end = e ? toMs(e, opts.tz) : start + (s.isDate ? 86_400_000 : 0);
  if (end <= opts.from || start >= opts.to) return;
  out.push({
    // One-off events are identified by UID alone, so moving them is a move (not cancel + add);
    // recurring instances by UID + original start (RECURRENCE-ID).
    key: rid ? `${uid}|${rid.toString()}` : uid, uid, title: (title || '(no title)').trim(), start, end, allDay: s.isDate,
    ...(location ? { location } : {}),
  });
}

function status(c: ICAL.Component): string {
  return String(c.getFirstPropertyValue('status') ?? '').toUpperCase();
}

/** Dates and floating times are wall-clock in the user's zone; zoned/UTC times convert directly. */
function toMs(t: ICAL.Time, tz: string): number {
  const floating = t.isDate || !t.zone || t.zone === ICAL.Timezone.localTimezone;
  return floating ? zonedToUtc(t.year, t.month, t.day, t.isDate ? 0 : t.hour, t.isDate ? 0 : t.minute, tz) : t.toJSDate().getTime();
}
