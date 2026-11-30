import type { Entry } from '../model/entry.js';
import type { Settings } from '../model/settings.js';
import type { Signal } from '../model/signal.js';
import type { Rule } from '../model/rule.js';
import type { KnownContact } from '../parse/capture.js';
import { formatHHMM, startOfLocalDay, tzOffsetMinutes, zonedParts } from '../time/zoned.js';
import type { CaptureAiOutput } from './spec.js';

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ymd = (ms: number, tz: string) => {
  const z = zonedParts(ms, tz);
  return `${DAY[z.weekday]} ${z.year}-${String(z.month).padStart(2, '0')}-${String(z.day).padStart(2, '0')}`;
};

/**
 * Date grounding shared by all prompts: small models mis-compute weekdays, so the prompt lists the next
 * 14 local dates explicitly (found in the S8 spike: "Tuesday" resolved to a Wednesday).
 */
/** Local ISO 8601 with offset, e.g. 2026-11-30T10:00:00+01:00 (models resolve "in 2 hours" from local time). */
export function localIso(ms: number, tz: string): string {
  const z = zonedParts(ms, tz);
  const off = tzOffsetMinutes(ms, tz);
  const p = (n: number) => String(Math.abs(n)).padStart(2, '0');
  return `${z.year}-${p(z.month)}-${p(z.day)}T${p(z.hour)}:${p(z.minute)}:${p(z.second)}${off < 0 ? '-' : '+'}${p(Math.trunc(off / 60))}:${p(off % 60)}`;
}

export function groundingVars(now: number, tz: string): Record<string, string> {
  const day0 = startOfLocalDay(now, tz);
  const days = Array.from({ length: 14 }, (_, i) => ymd(day0 + i * 86_400_000 + 3 * 3_600_000, tz)); // +3h: DST-safe
  return { now: localIso(now, tz), tz, today: days[0]!, calendar: days.map((d, i) => `${d}${i === 0 ? ' (today)' : i === 1 ? ' (tomorrow)' : ''}`).join('\n') };
}

/** Build template variables for parseCapture. */
export function captureVars(entry: Pick<Entry, 'raw' | 'title' | 'kind' | 'start' | 'due' | 'priority'>, ctx: {
  now: number; settings: Settings; contacts: KnownContact[];
}): Record<string, unknown> {
  return {
    ...groundingVars(ctx.now, ctx.settings.tz),
    contacts: ctx.contacts.slice(0, 50).map((c) => c.name).join(', '),
    draft: { kind: entry.kind, title: entry.title, start: iso(entry.start), due: iso(entry.due), priority: entry.priority },
    text: entry.raw ?? entry.title,
  };
}

/** Build template variables for triageSignal. */
export function triageVars(signal: Pick<Signal, 'source' | 'app' | 'sender' | 'title' | 'text'>, ctx: {
  now: number; settings: Settings; vip: boolean; agenda: Array<Pick<Entry, 'start' | 'title'>>;
  rules: Rule[]; feedback: string[];
}): Record<string, unknown> {
  const tz = ctx.settings.tz;
  return {
    ...groundingVars(ctx.now, tz),
    source: signal.source, app: signal.app, sender: signal.sender, vip: ctx.vip ? 'yes' : 'no',
    agenda: ctx.agenda.filter((e) => e.start).slice(0, 12).map((e) => `${formatHHMM(e.start!, tz)} ${e.title}`).join('\n'),
    rules: ctx.rules.filter((r) => r.enabled && !r.deletedAt).slice(0, 20)
      .map((r) => `- ${r.label}: ${r.action}${r.priority ?? ''} when ${JSON.stringify(r.match)}`).join('\n'),
    feedback: ctx.feedback.slice(0, 10).join('\n'),
    title: signal.title.slice(0, 200),
    text: signal.text.slice(0, 500),
  };
}

const iso = (ms?: number) => (ms === undefined ? undefined : new Date(ms).toISOString());

/**
 * Merge an AI capture parse into an entry as a field-path patch.
 * Fields listed in entry.userEdited are never touched; read-only entries are left alone.
 */
export function mergeCaptureAi(entry: Entry, ai: CaptureAiOutput, settings: Settings, now: number): Partial<Entry> {
  if (entry.source.readOnly) return {};
  const locked = new Set(entry.userEdited);
  const patch: Partial<Entry> = {};
  const set = <K extends keyof Entry>(k: K, v: Entry[K] | undefined) => {
    if (v === undefined || locked.has(k as string)) return;
    patch[k] = v;
  };
  set('kind', ai.kind);
  set('title', ai.title);
  set('headline', ai.headline);
  set('priority', ai.priority);
  set('contactNames', ai.contactNames);
  const kind = patch.kind ?? entry.kind;
  if (kind === 'event' || kind === 'reminder') {
    set('start', ai.start);
    set('end', ai.end);
    set('allDay', ai.allDay);
  }
  if (kind === 'task') set('due', ai.due ?? ai.start);
  if (!locked.has('remindAt')) {
    const start = patch.start ?? entry.start;
    if (kind === 'reminder' && start) patch.remindAt = [start];
    else if (kind === 'event' && start && !(patch.allDay ?? entry.allDay)) {
      patch.remindAt = [start - settings.eventLeadMinutes * 60000].filter((t) => t > now);
    }
  }
  return patch;
}
