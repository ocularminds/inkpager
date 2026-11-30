import { z } from 'zod';
import { Doc, Millis, Priority } from './common.js';
import { AiState } from './ai.js';

export const SignalSource = z.enum(['mirror', 'email', 'gcal_change', 'capture', 'test']);
export type SignalSource = z.infer<typeof SignalSource>;

export const TriageCategory = z.enum([
  'personal', 'work', 'social', 'finance', 'travel', 'health', 'alert', 'security', 'promo', 'other',
]);

export const TriageResult = z.object({
  headline: z.string().min(1).max(40),
  priority: Priority,
  category: TriageCategory,
  reason: z.string().min(1).max(160),
  actionable: z.boolean(),
  collapseKey: z.string().nullable().optional(),
});
export type TriageResult = z.infer<typeof TriageResult>;

export const PrefilterVerdict = z.enum(['pass', 'muted', 'duplicate', 'collapsed']);
export type PrefilterVerdict = z.infer<typeof PrefilterVerdict>;

export const Signal = Doc.extend({
  source: SignalSource,
  app: z.string().optional(),
  sender: z.string().optional(),
  threadKey: z.string().optional(),
  title: z.string(),
  text: z.string().max(500),
  receivedAt: Millis,
  device: z.string().optional(),
  prefilter: z
    .object({ verdict: PrefilterVerdict, ruleId: z.string().optional(), pageId: z.string().optional() })
    .optional(),
  ai: AiState,
  result: TriageResult.optional(),
});
export type Signal = z.infer<typeof Signal>;
