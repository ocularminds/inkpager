import { initInkPager, type InkPagerFirebase } from '@inkpager/core/firebase';
import { initWebAppCheck } from '../security/appcheck';

let instance: InkPagerFirebase | null = null;

/** True when the web build talks to the local Emulator Suite (pnpm emulators) and the demo project. */
export const usingEmulators = process.env.EXPO_PUBLIC_USE_EMULATORS === '1';

/** Lazily initialised Firebase JS SDK (web only). */
export function web(): InkPagerFirebase {
  instance ??= usingEmulators
    ? initInkPager(
        { apiKey: 'demo-key', projectId: 'demo-inkpager', appId: '1:0:web:0', authDomain: 'localhost' },
        { emulators: { host: '127.0.0.1', firestorePort: 8080, authPort: 9099 } },
      )
    : initInkPager({
        apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
        authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
        projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
        appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
        messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      }, { onApp: (app) => initWebAppCheck(app, false) });
  return instance;
}
