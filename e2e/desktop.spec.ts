import { expect, test, type Locator } from '@playwright/test';

const vis = (l: Locator) => l.filter({ visible: true }).first();

test.use({ viewport: { width: 1280, height: 800 } });

/** Desktop pager in Chrome: installable PWA (manifest + service worker), keyboard shortcuts, wide layout. */
test('desktop: PWA, hotkeys and wide layout', async ({ page }) => {
  await page.goto('/?pwa=1');
  await page.getByLabel('Email').fill(`d${Date.now()}@example.com`);
  await page.getByLabel('Password').fill('secret123');
  await page.getByText('CREATE ACCOUNT').click();
  await expect(vis(page.getByText('NO NEW MSGS'))).toBeVisible({ timeout: 30_000 });

  expect(await page.locator('link[rel="manifest"]').getAttribute('href')).toBe('/manifest.webmanifest');
  const manifest = await page.request.get('/manifest.webmanifest');
  expect(manifest.ok()).toBe(true);
  expect((await manifest.json()).display).toBe('standalone');
  await expect.poll(() => page.evaluate(async () => Boolean(await navigator.serviceWorker.getRegistration('/'))), { timeout: 15_000 }).toBe(true);

  const status = vis(page.getByText('INKPAGER', { exact: true }));
  expect((await status.boundingBox())!.x).toBeLessThan(200); // wide column, not the 40-col pocket layout centred at ~430px

  await page.keyboard.press('c');
  await expect(vis(page.getByRole('textbox', { name: 'Capture' }))).toBeVisible();
  await page.mouse.click(10, 10); // leave the text field so shortcuts apply
  await page.keyboard.press('a');
  await expect(vis(page.getByText('AGENDA · 7 DAYS'))).toBeVisible();
});
