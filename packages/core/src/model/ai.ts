import { z } from 'zod';
import { Millis } from './common.js';

export const AiTask = z.enum(['parseCapture', 'triageSignal']);
export type AiTask = z.infer<typeof AiTask>;

export const AiLifecycle = z.enum(['pending', 'leased', 'done', 'failed', 'skipped']);
export type AiLifecycle = z.infer<typeof AiLifecycle>;

export const AiSource = z.enum(['cloud', 'on_device', 'deterministic']);
export type AiSource = z.infer<typeof AiSource>;

export const AiState = z.object({
  state: AiLifecycle,
  task: AiTask,
  leaseOwner: z.string().nullable().optional(),
  leaseUntil: Millis.nullable().optional(),
  attempts: z.number().int().nonnegative().default(0),
  model: z.string().nullable().optional(),
  mode: AiSource.nullable().optional(),
  specVersion: z.string().nullable().optional(),
  doneAt: Millis.nullable().optional(),
  error: z.string().nullable().optional(),
});
export type AiState = z.infer<typeof AiState>;
