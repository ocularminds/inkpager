import { getGenerativeModel, InferenceSource, type AI, type GenerativeModel } from 'firebase/ai';
import type { AiTransport, GenerateRequest, GenerateResult } from '../ai/transport.js';

/**
 * Firebase AI Logic hybrid inference for the web (Chrome): Gemini Nano via the Prompt API when
 * available, otherwise cloud Gemini. The on-device path ignores systemInstruction/generationConfig
 * (ADR 0001), so the system prompt and JSON Schema are also passed through onDeviceParams.
 */
export class WebTransport implements AiTransport {
  readonly name = 'web-hybrid';
  private readonly models = new Map<string, GenerativeModel>();

  constructor(private readonly ai: AI) {}

  /** Never blocks startup: browsers with the Prompt API disabled may never resolve availability(). */
  async onDeviceAvailable(timeoutMs = 3000): Promise<boolean> {
    const lm = (globalThis as { LanguageModel?: { availability(): Promise<string> } }).LanguageModel;
    if (!lm) return false;
    const timeout = new Promise<string>((resolve) => setTimeout(() => resolve('timeout'), timeoutMs));
    try { return (await Promise.race([lm.availability(), timeout])) === 'available'; } catch { return false; }
  }

  private model(req: GenerateRequest): GenerativeModel {
    const key = `${req.model}|${req.mode}|${req.system.length}|${JSON.stringify(req.schema).length}`;
    let m = this.models.get(key);
    if (!m) {
      m = getGenerativeModel(this.ai, {
        mode: req.mode,
        inCloudParams: {
          model: req.model,
          systemInstruction: req.system,
          // No maxOutputTokens cap: Gemini 3 thinking tokens count against it and truncated JSON (S8 spike).
          generationConfig: { responseMimeType: 'application/json', responseJsonSchema: req.schema },
        },
        onDeviceParams: {
          createOptions: { initialPrompts: [{ role: 'system', content: [{ type: 'text', value: req.system }] }] },
          promptOptions: { responseConstraint: req.schema },
        },
      });
      this.models.set(key, m);
    }
    return m;
  }

  async generate(req: GenerateRequest): Promise<GenerateResult> {
    const res = await this.model(req).generateContent(req.prompt);
    const onDevice = res.response.inferenceSource === InferenceSource.ON_DEVICE;
    return { text: res.response.text(), source: onDevice ? 'on_device' : 'cloud', model: onDevice ? 'gemini-nano' : req.model };
  }
}
