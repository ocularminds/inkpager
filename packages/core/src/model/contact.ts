import { z } from 'zod';
import { Doc } from './common.js';

export const Contact = Doc.extend({
  name: z.string().min(1),
  aliases: z.array(z.string()).default([]),
  vip: z.boolean().default(false),
  handles: z
    .object({
      email: z.array(z.string()).default([]),
      phone: z.array(z.string()).default([]),
      app: z.record(z.string(), z.array(z.string())).default({}),
    })
    .default({ email: [], phone: [], app: {} }),
});
export type Contact = z.infer<typeof Contact>;
