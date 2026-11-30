/**
 * Chrome's built-in Gemini Nano (Prompt API): the local model Firebase AI Logic's hybrid mode uses on the web.
 * Chrome can report the model as "downloadable" on capable hardware; it downloads only after a user gesture.
 */
export type NanoStatus = 'available' | 'downloadable' | 'downloading' | 'unavailable';

interface PromptApi {
  availability(): Promise<string>;
  create(options?: { monitor?(m: EventTarget): void }): Promise<{ destroy(): void }>;
}

const promptApi = () => (globalThis as { LanguageModel?: PromptApi }).LanguageModel;
const KNOWN: readonly string[] = ['available', 'downloadable', 'downloading', 'unavailable'];

/** Never blocks: with the Prompt API disabled, availability() may never resolve. */
export async function nanoStatus(timeoutMs = 3000): Promise<NanoStatus> {
  const lm = promptApi();
  if (!lm) return 'unavailable';
  const timeout = new Promise<string>((resolve) => setTimeout(() => resolve('unavailable'), timeoutMs));
  try {
    const s = await Promise.race([lm.availability(), timeout]);
    return KNOWN.includes(s) ? (s as NanoStatus) : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

/** Downloads Gemini Nano. Call from a click handler (Chrome requires user activation). Progress is 0..1. */
export async function downloadNano(onProgress?: (fraction: number) => void): Promise<boolean> {
  const lm = promptApi();
  if (!lm) return false;
  try {
    const session = await lm.create({
      monitor(m) { m.addEventListener('downloadprogress', (e) => onProgress?.((e as Event & { loaded: number }).loaded)); },
    });
    session.destroy();
    return true;
  } catch {
    return false;
  }
}
