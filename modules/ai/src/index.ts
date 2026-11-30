import { requireNativeModule } from 'expo';
import type { AiTransport, GenerateRequest, GenerateResult } from '@inkpager/core';

interface Native {
  onDeviceAvailable(): Promise<boolean>;
  generate(req: { task: string; system: string; prompt: string; schema: string; mode: string; model: string }): Promise<GenerateResult>;
}

const native = requireNativeModule<Native>('InkAi');

/**
 * Native Firebase AI Logic hybrid transport. `req.task` selects the compile-time schema on
 * Android (KSP @Generable classes); iOS converts the JSON Schema at runtime. Prompting, validation and
 * retries stay in TypeScript (TransportEngine).
 */
export class NativeTransport implements AiTransport {
  readonly name = 'native-hybrid';
  onDeviceAvailable(): Promise<boolean> {
    return native.onDeviceAvailable();
  }
  generate(req: GenerateRequest): Promise<GenerateResult> {
    return native.generate({
      task: req.task, system: req.system, prompt: req.prompt, schema: JSON.stringify(req.schema), mode: req.mode, model: req.model,
    });
  }
}
