import { defineConfig } from '@playwright/test';

// Both targets use the real Firebase project. Select the deployed release with INKPAGER_HOSTED=1.
const hosted = process.env.INKPAGER_HOSTED === '1';
const local = 'http://localhost:8082';
export default defineConfig({
  testDir: 'e2e',
  testMatch: 'production.spec.ts',
  timeout: 180_000,
  use: {
    baseURL: hosted ? 'https://decionis-inkpager.web.app' : local,
    channel: 'chrome',
    viewport: { width: 412, height: 860 },
    actionTimeout: 30_000,
  },
  webServer: hosted ? undefined : {
    command: 'pnpm --filter @inkpager/pager exec expo start --web --port 8082',
    url: local,
    timeout: 180_000,
    reuseExistingServer: false,
    env: { EXPO_PUBLIC_USE_EMULATORS: '0', CI: '1' },
  },
});
