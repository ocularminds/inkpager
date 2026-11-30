import { getApp } from '@react-native-firebase/app';
import { initializeAppCheck, ReactNativeFirebaseAppCheckProvider } from '@react-native-firebase/app-check';

/**
 * Native App Check, initialised from the app entry (index.ts) before any Firebase use, including headless push.
 * The native Firebase AI Logic SDKs (modules/ai) pick it up automatically.
 * Release: Play Integrity (Android), App Attest with DeviceCheck fallback (iOS). Development: debug provider.
 */
const debugToken = process.env.EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN;
const provider = new ReactNativeFirebaseAppCheckProvider();
provider.configure({
  android: { provider: __DEV__ ? 'debug' : 'playIntegrity', ...(debugToken ? { debugToken } : {}) },
  apple: { provider: __DEV__ ? 'debug' : 'appAttestWithDeviceCheckFallback', ...(debugToken ? { debugToken } : {}) },
});
try {
  initializeAppCheck(getApp(), { provider, isTokenAutoRefreshEnabled: true });
} catch (e) {
  console.warn('[inkpager] App Check', e);
}

/** Web-only API; no-op on native (kept so imports are platform-neutral). */
export function initWebAppCheck(): void {}
