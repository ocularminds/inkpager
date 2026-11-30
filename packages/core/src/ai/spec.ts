import { z } from 'zod';
import type { AiTask } from '../model/ai.js';
import { EntryKind } from '../model/entry.js';
import { TriageResult } from '../model/signal.js';
import { clampPriority, toHeadline } from '../text/headline.js';
import parseCaptureV1 from '../../../../contracts/ai/capture.json' with { type: 'json' };
import triageSignalV1 from '../../../../contracts/ai/triage.json' with { type: 'json' };

export interface SpecFile {
  task: AiTask;
  version: string;
  systemInstruction: string;
  userTemplate: string;
  responseSchema: Record<string, unknown>;
}

export interface AiSpec<T> extends SpecFile {
  /** Validate + normalise raw JSON from the model. Throws on irreparable output. */
  parse(raw: unknown): T;
}

export function renderTemplate(tpl: string, vars: Record<string, unknown>): string {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k: string) => {
    const v = vars[k];
    if (v === undefined || v === null || v === '') return '(none)';
    return typeof v === 'string' ? v : JSON.stringify(v);
  });
}

/** Strip ```json fences and parse. On-device models sometimes wrap output. */
export function parseJsonLoose(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  return JSON.parse(t);
}

const isoOpt = z
  .string()
  .optional()
  .transform((s) => (s ? Date.parse(s) : undefined))
  .refine((n) => n === undefined || Number.isFinite(n), 'invalid ISO date');

export const CaptureAiOutput = z.object({
  kind: EntryKind,
  title: z.string().min(1),
  headline: z.string().min(1),
  priority: z.unknown().transform((v) => clampPriority(v)),
  start: isoOpt,
  end: isoOpt,
  due: isoOpt,
  allDay: z.boolean().optional(),
  contactNames: z.array(z.string()).default([]),
});
export type CaptureAiOutput = z.output<typeof CaptureAiOutput>;

const triageLoose = z.object({
  headline: z.string().min(1),
  priority: z.unknown(),
  category: z.string(),
  reason: z.string().min(1),
  actionable: z.boolean().default(false),
  collapseKey: z.string().nullable().optional(),
});

export const parseCaptureSpec: AiSpec<CaptureAiOutput> = {
  ...(parseCaptureV1 as SpecFile),
  parse(raw) {
    const out = CaptureAiOutput.parse(raw);
    return { ...out, headline: toHeadline(out.headline), title: out.title.trim() };
  },
};

export const triageSignalSpec: AiSpec<TriageResult> = {
  ...(triageSignalV1 as SpecFile),
  parse(raw) {
    const l = triageLoose.parse(raw);
    const category = TriageResult.shape.category.safeParse(l.category);
    return TriageResult.parse({
      headline: toHeadline(l.headline),
      priority: clampPriority(l.priority),
      category: category.success ? category.data : 'other',
      reason: l.reason.slice(0, 160),
      actionable: l.actionable,
      collapseKey: l.collapseKey ?? null,
    });
  },
};

export const SPECS = { parseCapture: parseCaptureSpec, triageSignal: triageSignalSpec } as const;
