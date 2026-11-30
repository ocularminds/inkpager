import * as chrono from 'chrono-node';
import type { EntryKind } from '../model/entry.js';
import type { Priority } from '../model/common.js';
import type { Settings } from '../model/settings.js';
import { cleanText, toHeadline } from '../text/headline.js';
import { parseHHMM, tzOffsetMinutes, zonedParts, zonedToUtc } from '../time/zoned.js';

export interface KnownContact { id: string; name: string; aliases?: string[] }

export interface CaptureDraft {
  kind: EntryKind;
  title: string;
  start?: number;
  end?: number;
  allDay?: boolean;
  due?: number;
  remindAt: number[];
  contactIds: string[];
  contactNames: string[];
  headline: string;
  priority: Priority;
  /** 'low' when the deterministic parser had to guess; the AI pass should refine. */
  confidence: 'high' | 'low';
}

const PREFIXES: Array<[RegExp, EntryKind]> = [
  [/^\s*(?:remind\s+me\s+(?:to\s+)?|reminder[:\s]+)/i, 'reminder'],
  [/^\s*(?:todo|to-do|task)[:\s]+/i, 'task'],
  [/^\s*(?:note|idea)[:\s]+/i, 'note'],
  [/^\s*(?:event|meeting)[:\s]+/i, 'event'],
];
const PRIORITY_TOKEN = /(?:^|\s)!p?([1-5])(?=\s|$)/i;
const URGENT_WORDS = /\b(urgent|asap)\b/i;
const MENTION = /@([\p{L}][\p{L}'-]*)/gu;
const DANGLING = /\b(at|on|by|for|from|next|this|due)\s*$/i;

/** Deterministic, offline, zero-latency parse of a free-text capture. */
export function parseCapture(
  rawInput: string,
  opts: { now: number; settings: Settings; contacts?: KnownContact[] },
): CaptureDraft {
  const { now, settings } = opts;
  const tz = settings.tz;
  let text = cleanText(rawInput);
  let kind: EntryKind | undefined;
  let confidence: 'high' | 'low' = 'high';

  for (const [re, k] of PREFIXES) {
    if (re.test(text)) { kind = k; text = text.replace(re, ''); break; }
  }

  let priority: Priority | undefined;
  const pm = text.match(PRIORITY_TOKEN);
  if (pm) { priority = Number(pm[1]) as Priority; text = text.replace(PRIORITY_TOKEN, ' '); }

  // Contacts: explicit @mentions, plus known contact names appearing as words.
  const contactNames = new Set<string>();
  for (const m of text.matchAll(MENTION)) contactNames.add(m[1]!);
  text = text.replace(MENTION, '$1');
  const contactIds: string[] = [];
  for (const c of opts.contacts ?? []) {
    const names = [c.name, ...(c.aliases ?? [])];
    const hit = names.find((n) => new RegExp(`\\b${escapeRe(n)}\\b`, 'i').test(text));
    if (hit) { contactIds.push(c.id); contactNames.add(c.name); }
  }

  // Dates.
  const ref = { instant: new Date(now), timezone: tzOffsetMinutes(now, tz) };
  const results = chrono.parse(text, ref, { forwardDate: true });
  const r = results[0];
  let start: number | undefined, end: number | undefined, allDay: boolean | undefined;
  if (r) {
    const hasTime = r.start.isCertain('hour');
    start = r.start.date().getTime();
    if (!hasTime) {
      // Date only → pin to local midnight of that date.
      const z = zonedParts(start, tz);
      start = zonedToUtc(z.year, z.month, z.day, 0, 0, tz);
      allDay = true;
    }
    if (r.end) end = r.end.date().getTime();
    text = (text.slice(0, r.index) + ' ' + text.slice(r.index + r.text.length)).trim();
    text = cleanText(text).replace(DANGLING, '').trim();
    text = text.replace(/\s+([,.;:])/g, '$1');
  }

  const title = capitalize(cleanText(text)) || capitalize(cleanText(rawInput));

  if (!kind) kind = start !== undefined && !allDay ? 'event' : 'task';

  const draft: CaptureDraft = {
    kind, title, remindAt: [], contactIds, contactNames: [...contactNames],
    headline: toHeadline(title), priority: priority ?? settings.defaults.kind[kind], confidence,
  };

  switch (kind) {
    case 'event':
      if (start === undefined) { confidence = 'low'; break; }
      draft.start = start;
      draft.allDay = allDay;
      draft.end = end ?? (allDay ? undefined : start + settings.defaultEventMinutes * 60000);
      if (!allDay) draft.remindAt = [start - settings.eventLeadMinutes * 60000].filter((t) => t > now);
      break;
    case 'reminder': {
      if (start === undefined) { confidence = 'low'; break; }
      let at = start;
      if (allDay) {
        const z = zonedParts(start, tz);
        const { h, m } = parseHHMM(settings.defaultReminderTime);
        at = zonedToUtc(z.year, z.month, z.day, h, m, tz);
      }
      draft.start = at;
      draft.remindAt = [at];
      break;
    }
    case 'task':
      if (start !== undefined) { draft.due = start; draft.allDay = allDay; }
      break;
    case 'note':
      break;
  }
  if (!priority && URGENT_WORDS.test(rawInput) && draft.priority < 4) draft.priority = 4;
  draft.confidence = confidence;
  return draft;
}

function capitalize(s: string): string {
  return s ? s[0]!.toUpperCase() + s.slice(1) : s;
}
function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
