/** Timezone helpers built on Intl only (no tz database dependency). */

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short',
    });
    fmtCache.set(tz, f);
  }
  return f;
}

export interface ZonedParts { year: number; month: number; day: number; hour: number; minute: number; second: number; weekday: number }
const WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function zonedParts(ms: number, tz: string): ZonedParts {
  const p: Record<string, string> = {};
  for (const part of fmt(tz).formatToParts(new Date(ms))) p[part.type] = part.value;
  return {
    year: Number(p.year), month: Number(p.month), day: Number(p.day),
    hour: Number(p.hour), minute: Number(p.minute), second: Number(p.second),
    weekday: WD[p.weekday ?? 'Sun'] ?? 0,
  };
}

/** Offset of tz from UTC at instant ms, in minutes (e.g. +60 for CET). */
export function tzOffsetMinutes(ms: number, tz: string): number {
  const z = zonedParts(ms, tz);
  const asUtc = Date.UTC(z.year, z.month - 1, z.day, z.hour, z.minute, z.second);
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
}

/** Convert a wall-clock time in tz to epoch ms (handles DST by re-checking the offset). */
export function zonedToUtc(year: number, month: number, day: number, hour: number, minute: number, tz: string): number {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  let ms = guess - tzOffsetMinutes(guess, tz) * 60000;
  const off2 = tzOffsetMinutes(ms, tz);
  ms = guess - off2 * 60000;
  return ms;
}

export function parseHHMM(s: string): { h: number; m: number } {
  const [h, m] = s.split(':').map(Number);
  return { h: h ?? 0, m: m ?? 0 };
}

/** Is the local time of `ms` inside [start, end) (HH:MM), supporting windows that wrap midnight? */
export function inLocalWindow(ms: number, tz: string, start: string, end: string): boolean {
  const z = zonedParts(ms, tz);
  const now = z.hour * 60 + z.minute;
  const a = parseHHMM(start), b = parseHHMM(end);
  const s = a.h * 60 + a.m, e = b.h * 60 + b.m;
  if (s === e) return false;
  return s < e ? now >= s && now < e : now >= s || now < e;
}

/** Next instant (strictly after `ms`) at local wall time HH:MM in tz. */
export function nextLocalTime(ms: number, tz: string, hhmm: string): number {
  const { h, m } = parseHHMM(hhmm);
  const z = zonedParts(ms, tz);
  for (let addDays = 0; addDays < 3; addDays++) {
    const d = new Date(Date.UTC(z.year, z.month - 1, z.day + addDays));
    const t = zonedToUtc(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), h, m, tz);
    if (t > ms) return t;
  }
  throw new Error('unreachable');
}

/** Earliest next occurrence among several HH:MM times. */
export function nextOfLocalTimes(ms: number, tz: string, times: string[]): number | null {
  if (!times.length) return null;
  return Math.min(...times.map((t) => nextLocalTime(ms, tz, t)));
}

/** Start of local day containing ms. */
export function startOfLocalDay(ms: number, tz: string): number {
  const z = zonedParts(ms, tz);
  return zonedToUtc(z.year, z.month, z.day, 0, 0, tz);
}

export function formatHHMM(ms: number, tz: string): string {
  const z = zonedParts(ms, tz);
  return `${String(z.hour).padStart(2, '0')}:${String(z.minute).padStart(2, '0')}`;
}
