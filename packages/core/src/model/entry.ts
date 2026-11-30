import { z } from 'zod';
import { Doc, Millis, Priority } from './common.js';
import { AiState } from './ai.js';

export const EntryKind = z.enum(['event', 'task', 'reminder', 'note']);
export type EntryKind = z.infer<typeof EntryKind>;

export const Entry = Doc.extend({
  kind: EntryKind,
  title: z.string().min(1),
  body: z.string().optional(),
  raw: z.string().optional(),
  start: Millis.optional(),
  end: Millis.optional(),
  allDay: z.boolean().optional(),
  due: Millis.optional(),
  tz: z.string(),
  rrule: z.string().optional(),
  remindAt: z.array(Millis).default([]),
  status: z.enum(['open', 'done', 'cancelled']).default('open'),
  contactIds: z.array(z.string()).default([]),
  contactNames: z.array(z.string()).default([]),
  source: z.object({
    kind: z.enum(['capture', 'gcal']),
    device: z.string().optional(),
    externalId: z.string().optional(),
    readOnly: z.boolean().optional(),
  }),
  /** Field paths the user edited by hand; AI never overwrites these. */
  userEdited: z.array(z.string()).default([]),
  headline: z.string().max(40),
  priority: Priority,
  ai: AiState,
});
export type Entry = z.infer<typeof Entry>;
