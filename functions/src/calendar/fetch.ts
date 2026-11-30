const MAX_BYTES = 5 * 1024 * 1024;

/** Only public https URLs (no IP literals / localhost): the server fetches user-supplied URLs. */
export function isAllowedCalendarUrl(raw: string): boolean {
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== 'https:') return false;
  const h = u.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(':')) return false; // IPv4/IPv6 literals
  return true;
}

export type IcsFetcher = (url: string) => Promise<string>;

export const fetchIcs: IcsFetcher = async (url) => {
  if (!isAllowedCalendarUrl(url)) throw new Error('calendar URL not allowed');
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000), redirect: 'follow', headers: { accept: 'text/calendar' } });
  if (!res.ok) throw new Error(`calendar fetch ${res.status}`);
  const text = await res.text();
  if (text.length > MAX_BYTES) throw new Error('calendar too large');
  if (!text.includes('BEGIN:VCALENDAR')) throw new Error('not an iCalendar feed');
  return text;
};
