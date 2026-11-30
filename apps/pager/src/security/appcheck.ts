import type { FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';

/**
 * Web App Check (ADR 0005: Firebase enforces it for AI Logic from 2027-01-21). reCAPTCHA Enterprise in production;
 * a registered debug token for local development. Skipped on the emulators (not enforced there).
 */
export function initWebAppCheck(app: FirebaseApp, emulators: boolean): void {
  if (emulators) return;
  const siteKey = process.env.EXPO_PUBLIC_RECAPTCHA_SITE_KEY;
  const debug = process.env.EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN;
  if (debug) (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string }).FIREBASE_APPCHECK_DEBUG_TOKEN = debug;
  if (!siteKey && !debug) {
    console.warn('[inkpager] App Check not configured on web (EXPO_PUBLIC_RECAPTCHA_SITE_KEY). Fine until enforcement is on.');
    return;
  }
  initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(siteKey ?? 'debug'), isTokenAutoRefreshEnabled: true });
}
