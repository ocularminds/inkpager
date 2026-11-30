import { z } from 'zod';
import { Doc, Millis, Priority } from './common.js';
import { AiSource } from './ai.js';

export const PageState = z.enum(['new', 'delivered', 'acked', 'snoozed', 'expired']);
export type PageState = z.infer<typeof PageState>;

export const Page = Doc.extend({
  headline: z.string().min(1).max(40),
  priority: Priority,
  reason: z.string(),
  sourceRef: z.object({ coll: z.enum(['signals', 'entries']), id: z.string() }),
  idempotencyKey: z.string(),
  state: PageState,
  deliverAt: Millis,
  snoozeUntil: Millis.nullable().optional(),
  ackedBy: z.string().nullable().optional(),
  ackedAt: Millis.nullable().optional(),
  count: z.number().int().positive().default(1),
  adjustments: z.array(z.string()).default([]),
  triage: z.object({
    by: z.enum(['ai', 'fallback', 'rule', 'schedule']),
    model: z.string().nullable().optional(),
    mode: AiSource.nullable().optional(),
    specVersion: z.string().nullable().optional(),
  }),
  feedback: z.enum(['should_not_page', 'should_page', 'ok']).nullable().optional(),
});
export type Page = z.infer<typeof Page>;
