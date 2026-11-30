import { z } from 'zod';
import { Doc, Priority } from './common.js';
import { SignalSource } from './signal.js';

export const RuleAction = z.enum(['mute', 'set', 'min', 'max']);

export const Rule = Doc.extend({
  label: z.string(),
  enabled: z.boolean().default(true),
  order: z.number().int().default(0),
  match: z.object({
    source: SignalSource.optional(),
    app: z.string().optional(),
    sender: z.string().optional(),
    keyword: z.string().optional(),
    vip: z.boolean().optional(),
  }),
  action: RuleAction,
  priority: Priority.optional(),
});
export type Rule = z.infer<typeof Rule>;
