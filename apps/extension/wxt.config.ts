import { existsSync, readFileSync } from 'node:fs';
import { defineConfig } from 'wxt';

// One source of Firebase web config: apps/pager/.env.local (written by `pnpm --filter @inkpager/pager config`).
function firebaseConfig() {
  const file = new URL('../pager/.env.local', import.meta.url);
  const env: Record<string, string> = existsSync(file)
    ? Object.fromEntries(readFileSync(file, 'utf8').trim().split('\n').map((l) => l.split('=') as [string, string]))
    : (process.env as Record<string, string>);
  return {
    apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '', authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
    projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '', appId: env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
    messagingSenderId: env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  };
}

export default defineConfig({
  manifest: {
    name: 'InkPager',
    description: 'Capture to your InkPager; on-device Gemini Nano first, cloud only as fallback.',
    permissions: ['contextMenus', 'storage', 'alarms', 'sidePanel', 'activeTab', 'scripting'],
    action: { default_title: 'InkPager' },
    commands: {
      capture: { suggested_key: { default: 'Alt+Shift+I' }, description: 'Capture the selected text to InkPager' },
    },
  },
  vite: () => ({
    define: {
      __FIREBASE_CONFIG__: JSON.stringify(firebaseConfig()),
      // Build against the local Emulator Suite (tests/CI): INKPAGER_EMULATORS=1 wxt build
      __USE_EMULATORS__: JSON.stringify(process.env.INKPAGER_EMULATORS === '1'),
      // Extension's own Firebase app id (registered for App Check custom provider); empty = App Check off.
      __EXT_APP_ID__: JSON.stringify(process.env.INKPAGER_EXT_APP_ID ?? ''),
    },
  }),
});
