import { defineConfig } from '@playwright/test';

// Expo web app against the Emulator Suite. Run via:
//   pnpm --filter @inkpager/functions build && npx firebase emulators:exec --only auth,firestore,functions --project demo-inkpager "npx playwright test"
export default defineConfig({
  testDir: 'e2e',
  testIgnore: 'production.spec.ts',
  timeout: 150_000,
  reporter: process.env.CI ? [['line'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:8081', channel: 'chrome', viewport: { width: 412, height: 860 }, trace: 'retain-on-failure' },
  webServer: {
    command: 'pnpm --filter @inkpager/pager exec expo start --web --port 8081',
    url: 'http://localhost:8081',
    timeout: 180_000,
    reuseExistingServer: true,
    env: { EXPO_PUBLIC_USE_EMULATORS: '1', CI: '1' },
  },
});
