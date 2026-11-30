import { expect, test, type Locator, type Page } from '@playwright/test';

// Expo Router's stack keeps previous screens mounted (hidden); act only on visible elements.
const vis = (l: Locator) => l.filter({ visible: true }).first();
const text = (page: Page, t: string) => vis(page.getByText(t, { exact: true }));

/**
 * Walking skeleton on the Expo web build + Emulator Suite. The demo project has no Firebase AI Logic,
 * so the worker's AI calls fail → after 3 attempts the Functions fallback creates the page.
 */
test('sign up → capture → agenda → test signal → page on ticker → WHY → ACK', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Email').fill(`t${Date.now()}@example.com`);
  await page.getByLabel('Password').fill('secret123');
  await page.getByText('CREATE ACCOUNT').click();
  await expect(vis(page.getByText('NO NEW MSGS'))).toBeVisible({ timeout: 30_000 });

  await text(page, '+ CAPTURE').click();
  await vis(page.getByRole('textbox', { name: 'Capture' })).fill('Dentist tomorrow 10am');
  await expect(vis(page.getByText(/EVENT P4/))).toBeVisible();
  await text(page, 'SAVE').click();
  await text(page, 'AGENDA').click();
  await expect(vis(page.getByText('Dentist'))).toBeVisible();
  await page.screenshot({ path: 'e2e/out/agenda.png' });
  await text(page, 'BACK').click();

  await vis(page.getByRole('button', { name: 'settings' })).click();
  await text(page, 'SEND TEST SIGNAL').click();
  await text(page, 'BACK').click();
  await expect(vis(page.getByText(/▶\d .*Prod is down/))).toBeVisible({ timeout: 100_000 });
  await page.screenshot({ path: 'e2e/out/pager.png' });

  await text(page, 'WHY').click();
  await expect(vis(page.getByText(/Fallback: default for capture, keyword "down"/))).toBeVisible();
  await page.screenshot({ path: 'e2e/out/why.png' });
  await text(page, 'ACK').click();
  await expect(vis(page.getByText('NO NEW MSGS'))).toBeVisible();
});
