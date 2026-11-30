import { z } from 'zod';
import { Millis } from './common.js';

/** users/{uid}/feeds/{id}: feed registry (managed by Functions, readable by the owner). Secrets never live here. */
export const Feed = z.object({
  id: z.string(),
  kind: z.enum(['gmail_script', 'gcal_ical']),
  label: z.string(),
  status: z.enum(['active', 'revoked', 'error']),
  createdAt: Millis,
  lastRunAt: Millis.nullable().optional(),
  lastError: z.string().nullable().optional(),
  count: z.number().int().nonnegative().optional(),
});
export type Feed = z.infer<typeof Feed>;
