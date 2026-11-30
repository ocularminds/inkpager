import { z } from 'zod';

/** Epoch milliseconds. All domain timestamps are plain numbers so models are SDK-agnostic. */
export const Millis = z.number().int().nonnegative();

export const Priority = z.literal([1, 2, 3, 4, 5]);
export type Priority = z.infer<typeof Priority>;

export const HEADLINE_MAX = 40;

export const Doc = z.object({
  id: z.string(),
  createdAt: Millis,
  updatedAt: Millis,
  deletedAt: Millis.nullable().optional(),
  rev: z.number().int().nonnegative().default(0),
});
