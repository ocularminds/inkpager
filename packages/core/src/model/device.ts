import { z } from 'zod';
import { Doc, Millis, Priority } from './common.js';

export const DeviceRole = z.enum(['pocket', 'mirror', 'ticker', 'capture']);
export type DeviceRole = z.infer<typeof DeviceRole>;

export const Platform = z.enum(['web', 'android', 'desktop', 'extension', 'ios']);
export type Platform = z.infer<typeof Platform>;

export const Device = Doc.extend({
  label: z.string(),
  roles: z.array(DeviceRole),
  platform: Platform,
  fcmToken: z.string().nullable().optional(),
  aiWorker: z.boolean(),
  capabilities: z.object({ onDeviceAi: z.boolean(), eink: z.boolean(), background: z.boolean() }),
  /** Minimum priority that makes this device buzz / notify. null = never. */
  buzzAt: Priority.nullable(),
  lastSeen: Millis,
});
export type Device = z.infer<typeof Device>;
