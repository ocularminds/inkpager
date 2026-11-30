import type { AiTransport } from '@inkpager/core';
import { NativeTransport } from '@inkpager/ai';

/** iOS: Apple Foundation Models → cloud Gemini. Android: Gemini Nano (AICore) → cloud Gemini. */
export function createTransport(): AiTransport {
  return new NativeTransport();
}
