import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, expect, test, type BrowserContext } from '@playwright/test';

/**
 * Real MV3 extension in Chrome against the emulators (build: INKPAGER_EMULATORS=1 pnpm --filter @inkpager/extension build).
 * Side panel sign-in, live preview, capture → Firestore, and the context-menu/hotkey queue path.
 */
const EXT = resolve('apps/extension/.output/chrome-mv3');
const FS = 'http://127.0.0.1:8080/v1/projects/demo-inkpager/databases/(default)/documents';

test('extension: side panel capture and queued capture reach Firestore', async () => {
  test.skip(!existsSync(chromium.executablePath()) || !existsSync(EXT),
    'needs Playwright Chromium (`npx playwright install chromium`) and an emulator build of the extension');
  test.setTimeout(120_000);
  // Branded Chrome no longer side-loads extensions; Playwright's bundled Chromium does.
  const context: BrowserContext = await chromium.launchPersistentContext('', {
    channel: 'chromium', headless: true,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--disable-features=DisableLoadExtensionCommandLineSwitch'],
  });
  const log: string[] = [];
  const step = (m: string) => log.push(`[step] ${m}`);
  try {
    step('waiting for extension service worker');
    const sw = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker', { timeout: 30_000 }));
    const id = new URL(sw.url()).host;
    step(`service worker ${sw.url()}`);

    const email = `x${Date.now()}@example.com`;
    const signUp = await (await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'secret123', returnSecureToken: true }),
    })).json() as { localId: string };

    const page = await context.newPage();
    page.on('console', (m) => log.push(`[panel ${m.type()}] ${m.text()}`));
    page.on('pageerror', (e) => log.push(`[panel error] ${e.message}`));
    step('open side panel');
    await page.goto(`chrome-extension://${id}/sidepanel.html`);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill('secret123');
    step('sign in');
    await page.getByRole('button', { name: 'SIGN IN' }).click();
    await expect(page.getByText('NO NEW MSGS').or(page.locator('#error:not(:empty)'))).toBeVisible({ timeout: 20_000 });
    step(`after sign-in: error="${(await page.locator('#error').textContent({ timeout: 1_000 }).catch(() => '')) ?? ''}"`);
    await expect(page.getByText('NO NEW MSGS')).toBeVisible({ timeout: 20_000 });
    step('signed in');

    await page.getByLabel('Capture').fill('todo: buy stamps');
    await expect(page.locator('#preview')).toHaveText('TASK P3 · Buy stamps');
    await page.getByRole('button', { name: 'SAVE' }).click();

    // Context-menu / hotkey path: the service worker queues, the open panel drains it.
    await sw.evaluate(() => chrome.storage.local.set({ 'inkpager.captureQueue': [{ text: 'remind me to call Alex tomorrow 2pm', at: Date.now() }] }));

    const titles = async () => {
      const r = await (await fetch(`${FS}/users/${signUp.localId}/entries`, { headers: { authorization: 'Bearer owner' } })).json() as { documents?: Array<{ fields: { title: { stringValue: string } } }> };
      return (r.documents ?? []).map((d) => d.fields.title.stringValue).sort();
    };
    await expect.poll(titles, { timeout: 20_000 }).toEqual(['Buy stamps', 'Call Alex']);
    await page.screenshot({ path: 'e2e/out/extension.png' });
  } finally {
    await test.info().attach('extension-log', { body: log.join('\n'), contentType: 'text/plain' });
    console.log(log.join('\n'));
    await context.close();
  }
});
