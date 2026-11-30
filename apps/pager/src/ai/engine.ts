import { DEFAULT_AI_CONFIG, TransportEngine, type AiConfig, type AiTransport } from '@inkpager/core';
import { createTransport } from './transport';

/** Shared orchestration over the platform transport. Config comes from Remote Config (defaults here). */
export function createEngine(config: AiConfig = DEFAULT_AI_CONFIG, transport: AiTransport = createTransport()) {
  const engine = new TransportEngine(transport, (task) => ({ model: config.models[task], mode: config.modes[task] }));
  return { engine, transport };
}
