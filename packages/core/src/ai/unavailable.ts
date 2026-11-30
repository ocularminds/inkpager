import type { AiEngine, AiOutcome } from './engine.js';
import type { AiSpec } from './spec.js';

/**
 * Engine for offline / failure paths. It doesn't call a model; callers use the
 * deterministic parser and fallbackTriage directly. It exists so the router can
 * report a uniform "not available" outcome.
 */
export class UnavailableEngine implements AiEngine {
  readonly name = 'unavailable';
  constructor(private readonly why: string) {}
  async run<T>(spec: AiSpec<T>): Promise<AiOutcome<T>> {
    return { ok: false, error: this.why, retryable: true, specVersion: spec.version };
  }
}
