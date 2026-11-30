import type { FirebaseApp } from 'firebase/app';
import { getRemoteConfig, fetchAndActivate, getValue } from 'firebase/remote-config';
import { DEFAULT_AI_CONFIG, type AiConfig, type InferenceModeName } from '../ai/engine.js';

const MODES: InferenceModeName[] = ['prefer_on_device', 'only_on_device', 'only_in_cloud', 'prefer_in_cloud'];

/** Remote Config keys (see firebase/remoteconfig.template.json). Falls back to defaults offline. */
export async function loadAiConfig(app: FirebaseApp, timeoutMs = 3000): Promise<AiConfig> {
  try {
    const rc = getRemoteConfig(app);
    rc.settings.minimumFetchIntervalMillis = 60 * 60 * 1000;
    rc.settings.fetchTimeoutMillis = timeoutMs;
    rc.defaultConfig = {
      ai_model_parseCapture: DEFAULT_AI_CONFIG.models.parseCapture,
      ai_model_triageSignal: DEFAULT_AI_CONFIG.models.triageSignal,
      ai_mode_parseCapture: DEFAULT_AI_CONFIG.modes.parseCapture,
      ai_mode_triageSignal: DEFAULT_AI_CONFIG.modes.triageSignal,
      ai_location: DEFAULT_AI_CONFIG.location,
      ai_backend: DEFAULT_AI_CONFIG.backend,
    };
    await fetchAndActivate(rc).catch(() => false);
    const mode = (k: string, d: InferenceModeName) => {
      const v = getValue(rc, k).asString() as InferenceModeName;
      return MODES.includes(v) ? v : d;
    };
    return {
      models: {
        parseCapture: getValue(rc, 'ai_model_parseCapture').asString() || DEFAULT_AI_CONFIG.models.parseCapture,
        triageSignal: getValue(rc, 'ai_model_triageSignal').asString() || DEFAULT_AI_CONFIG.models.triageSignal,
      },
      modes: {
        parseCapture: mode('ai_mode_parseCapture', DEFAULT_AI_CONFIG.modes.parseCapture),
        triageSignal: mode('ai_mode_triageSignal', DEFAULT_AI_CONFIG.modes.triageSignal),
      },
      backend: getValue(rc, 'ai_backend').asString() === 'agent' ? 'agent' : 'google',
      location: getValue(rc, 'ai_location').asString() || DEFAULT_AI_CONFIG.location,
    };
  } catch {
    return DEFAULT_AI_CONFIG;
  }
}
