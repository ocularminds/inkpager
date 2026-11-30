import type { AiSource, AiTask } from '../model/ai.js';
import type { AiEngine, AiOutcome, InferenceModeName } from './engine.js';
import { parseJsonLoose, renderTemplate, type AiSpec } from './spec.js';

/** One model call. The transport owns on-device vs cloud selection (Firebase AI Logic hybrid). */
export interface GenerateRequest {
  /** Task id; native transports use it to pick compile-time output types (Android KSP). */
  task: AiTask;
  system: string;
  prompt: string;
  /** JSON Schema for structured output (cloud responseJsonSchema / on-device constraint). */
  schema: Record<string, unknown>;
  mode: InferenceModeName;
  /** Cloud model used when no on-device model is available. */
  model: string;
}

export interface GenerateResult { text: string; source: Exclude<AiSource, 'deterministic'>; model: string | null }

/**
 * Platform bridge to Firebase AI Logic hybrid inference:
 * web → firebase/ai (Chrome Gemini Nano), Android → firebase-ai-ondevice (Gemini Nano/AICore),
 * iOS → Apple Foundation Models with Firebase GeminiLanguageModel fallback.
 */
export interface AiTransport {
  readonly name: string;
  /** True when a local model is ready right now (used for device capability + fleet routing). */
  onDeviceAvailable(): Promise<boolean>;
  generate(req: GenerateRequest): Promise<GenerateResult>;
}

class OutputError extends Error {}

/** Free-tier quota / rate limit from the cloud fallback (HTTP 429, RESOURCE_EXHAUSTED). */
export function isRateLimit(message: string): boolean {
  return /\b429\b|RESOURCE_EXHAUSTED|Too Many Requests|exceeded your current quota/i.test(message);
}

/** Shared orchestration: render → transport → decode → validate/normalise → one retry on bad output. */
export class TransportEngine implements AiEngine {
  readonly name: string;
  constructor(
    private readonly transport: AiTransport,
    private readonly pick: (task: AiSpec<unknown>['task']) => { model: string; mode: InferenceModeName },
  ) {
    this.name = `transport:${transport.name}`;
  }

  async run<T>(spec: AiSpec<T>, vars: Record<string, unknown>, modeOverride?: InferenceModeName): Promise<AiOutcome<T>> {
    const started = Date.now();
    const picked = this.pick(spec.task);
    const model = picked.model;
    const mode = modeOverride ?? picked.mode;
    const req: GenerateRequest = {
      task: spec.task, system: spec.systemInstruction, prompt: renderTemplate(spec.userTemplate, vars), schema: spec.responseSchema, mode, model,
    };
    let lastErr = 'unknown';
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await this.transport.generate(req);
        let value: T;
        try {
          value = spec.parse(parseJsonLoose(res.text));
        } catch (e) {
          throw new OutputError(e instanceof Error ? e.message : String(e));
        }
        return { ok: true, value, source: res.source, model: res.model, specVersion: spec.version, latencyMs: Date.now() - started };
      } catch (e) {
        lastErr = e instanceof Error ? e.message : String(e);
        if (!(e instanceof OutputError)) break; // transport errors: leave retry to the lease protocol
      }
    }
    return { ok: false, error: lastErr, retryable: true, specVersion: spec.version, rateLimited: isRateLimit(lastErr) };
  }
}
