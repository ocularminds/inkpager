import type { AiSource, AiTask } from '../model/ai.js';
import type { AiSpec } from './spec.js';

/** Mirrors firebase/ai InferenceMode values so core stays SDK-free. */
export type InferenceModeName = 'prefer_on_device' | 'only_on_device' | 'only_in_cloud' | 'prefer_in_cloud';

export interface AiConfig {
  models: Record<AiTask, string>;
  modes: Record<AiTask, InferenceModeName>;
  /** Firebase AI Logic backend: 'google' = Gemini Developer API (free tier), 'agent' = Agent Platform (Blaze). */
  backend: 'google' | 'agent';
  /** Agent Platform location (ignored for the Gemini Developer API). */
  location: string;
  /** Signal sources that may use the cloud fallback (Remote Config ai_cloud_sources). */
  cloudSources?: string[];
}

export const DEFAULT_AI_CONFIG: AiConfig = {
  models: { parseCapture: 'gemini-3.5-flash-lite', triageSignal: 'gemini-3.5-flash-lite' },
  modes: { parseCapture: 'prefer_on_device', triageSignal: 'prefer_on_device' },
  backend: 'google',
  location: 'global',
};

export type AiOutcome<T> =
  | { ok: true; value: T; source: AiSource; model: string | null; specVersion: string; latencyMs: number }
  | { ok: false; error: string; retryable: boolean; specVersion: string; rateLimited?: boolean };

export interface AiEngine {
  readonly name: string;
  /** `mode` overrides the configured InferenceMode (e.g. only_on_device for private content). */
  run<T>(spec: AiSpec<T>, vars: Record<string, unknown>, mode?: InferenceModeName): Promise<AiOutcome<T>>;
}
