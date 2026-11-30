import { defaultSettings, type Rule, type Settings } from '../src/index.js';

export const TZ = 'Europe/Prague';
export const settings = (over: Partial<Settings> = {}): Settings => ({ ...defaultSettings(TZ), ...over });
/** Monday 2026-11-30 10:00 Prague (UTC+1). */
export const NOW = Date.parse('2026-11-30T10:00:00+01:00');
export const at = (iso: string) => Date.parse(iso);

let n = 0;
export function rule(p: Partial<Rule> & Pick<Rule, 'match' | 'action'>): Rule {
  n++;
  return { id: `r${n}`, createdAt: n, updatedAt: n, rev: 0, label: `rule${n}`, enabled: true, order: n, ...p };
}
