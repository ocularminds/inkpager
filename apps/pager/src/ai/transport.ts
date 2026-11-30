import type { AiTransport } from '@inkpager/core';
import { WebTransport } from '@inkpager/core/firebase';
import { web } from '../data/web';

/** Web (Chrome): Firebase AI Logic hybrid — Gemini Nano via the Prompt API, cloud otherwise. */
export function createTransport(): AiTransport {
  return new WebTransport(web().ai);
}
