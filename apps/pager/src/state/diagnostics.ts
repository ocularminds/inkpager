import { Platform } from 'react-native';
import { reportDiagnostic, type Db } from '@inkpager/core/store';

const MAX_PER_SESSION = 20;

/** Report uncaught errors (web: window events; native: ErrorUtils) to users/{uid}/diagnostics. Returns a stop function. */
export function startDiagnostics(db: Db, uid: string): () => void {
  let sent = 0;
  const report = (message: string, stack?: string, context?: string) => {
    if (sent++ >= MAX_PER_SESSION) return;
    reportDiagnostic(db, uid, { platform: Platform.OS, message, stack, context });
  };
  const g = globalThis as unknown as {
    addEventListener?: (t: string, f: (e: unknown) => void) => void; removeEventListener?: (t: string, f: (e: unknown) => void) => void;
    ErrorUtils?: { getGlobalHandler(): (e: Error, fatal?: boolean) => void; setGlobalHandler(h: (e: Error, fatal?: boolean) => void): void };
  };
  if (Platform.OS === 'web' && g.addEventListener) {
    const onError = (e: unknown) => { const ev = e as { message?: string; error?: Error }; report(ev.message ?? 'error', ev.error?.stack, 'window.onerror'); };
    const onRejection = (e: unknown) => { const r = (e as { reason?: unknown }).reason; report(String((r as Error)?.message ?? r), (r as Error)?.stack, 'unhandledrejection'); };
    g.addEventListener('error', onError);
    g.addEventListener('unhandledrejection', onRejection);
    return () => { g.removeEventListener?.('error', onError); g.removeEventListener?.('unhandledrejection', onRejection); };
  }
  if (g.ErrorUtils) {
    const prev = g.ErrorUtils.getGlobalHandler();
    g.ErrorUtils.setGlobalHandler((e, fatal) => { report(e.message, e.stack, fatal ? 'fatal' : 'error'); prev(e, fatal); });
    return () => g.ErrorUtils?.setGlobalHandler(prev);
  }
  return () => {};
}
