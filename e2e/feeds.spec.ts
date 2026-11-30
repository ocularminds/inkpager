import { expect, test, type Locator, type Page } from '@playwright/test';

const vis = (l: Locator) => l.filter({ visible: true }).first();
const text = (page: Page, t: string) => vis(page.getByText(t, { exact: true }));

/** Feeds screen on the emulators: Gmail token (shown once) → listed → revoked; calendar URL validation + connect. */
test('feeds: gmail token lifecycle and calendar connect', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Email').fill(`f${Date.now()}@example.com`);
  await page.getByLabel('Password').fill('secret123');
  await page.getByText('CREATE ACCOUNT').click();
  await expect(vis(page.getByText('NO NEW MSGS'))).toBeVisible({ timeout: 30_000 });
  await vis(page.getByRole('button', { name: 'settings' })).click();
  await text(page, 'FEEDS').click();

  await text(page, 'NEW GMAIL FEED').click();
  await expect(vis(page.getByText('TOKEN (shown once)'))).toBeVisible({ timeout: 20_000 });
  await expect(vis(page.getByText(/^Gmail · ACTIVE · never ran$/))).toBeVisible({ timeout: 20_000 });
  await text(page, 'REVOKE').click();
  await expect(vis(page.getByText(/^Gmail · ACTIVE/))).toHaveCount(0, { timeout: 20_000 });

  const url = vis(page.getByRole('textbox', { name: 'iCal URL' }));
  await url.fill('http://insecure.example.com/cal.ics');
  await text(page, 'CONNECT').click();
  await expect(vis(page.getByText(/https iCal URLs/))).toBeVisible({ timeout: 20_000 });
  await url.fill('https://calendar.example.com/private/basic.ics');
  await text(page, 'CONNECT').click();
  await expect(vis(page.getByText(/^1 connected · ACTIVE/))).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: 'e2e/out/feeds.png' });
});
