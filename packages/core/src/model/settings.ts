import { z } from 'zod';
import { Priority } from './common.js';

const HHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const Settings = z.object({
  tz: z.string(),
  quietHours: z.object({ enabled: z.boolean(), start: HHMM, end: HHMM }),
  digestTimes: z.array(HHMM),
  maxBuzzPerHour: z.number().int().positive(),
  eventLeadMinutes: z.number().int().nonnegative(),
  defaultReminderTime: HHMM,
  defaultEventMinutes: z.number().int().positive(),
  defaults: z.object({
    kind: z.object({ event: Priority, task: Priority, reminder: Priority, note: Priority }),
    source: z.object({ mirror: Priority, email: Priority, gcal_change: Priority, capture: Priority, test: Priority }),
  }),
  mirrorAllowlist: z.array(z.string()),
  urgentKeywords: z.array(z.string()),
});
export type Settings = z.infer<typeof Settings>;

export function defaultSettings(tz: string): Settings {
  return {
    tz,
    quietHours: { enabled: true, start: '22:00', end: '07:00' },
    digestTimes: ['08:00', '17:30'],
    maxBuzzPerHour: 4,
    eventLeadMinutes: 10,
    defaultReminderTime: '09:00',
    defaultEventMinutes: 30,
    defaults: {
      kind: { event: 4, task: 3, reminder: 4, note: 1 },
      source: { mirror: 3, email: 2, gcal_change: 3, capture: 3, test: 3 },
    },
    mirrorAllowlist: [],
    urgentKeywords: ['urgent', 'asap', 'emergency', 'outage', 'down', 'now'],
  };
}
