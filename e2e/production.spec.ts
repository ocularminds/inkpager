import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';

const vis = (l: Locator) => l.filter({ visible: true }).first();
const text = (page: Page, t: string) => vis(page.getByText(t, { exact: true }));

/**
 * Production path in Chrome: real Auth + Firestore listeners + Firebase AI Logic (cloud branch: the test
 * profile has no Gemini Nano) + deployed Functions. The page must be AI-triaged, not the fallback.
 */
test('production sign-in, capture and Firebase AI Logic triage', async ({ page, context }) => {
  const output = process.env.INKPAGER_E2E_OUT ?? 'e2e/out';
  mkdirSync(output, { recursive: true });
  const email = `e2e${Date.now()}@inkpager.test`;
  const password = randomUUID();
  writeFileSync(join(output, 'prod-account.txt'), email); // for e2e/cleanup.mjs
  await page.goto('/');
  const emailInput = page.getByRole('textbox', { name: 'Email', exact: true });
  await emailInput.fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByText('CREATE ACCOUNT').click();
  await expect(vis(page.getByText('NO NEW MSGS'))).toBeVisible({ timeout: 30_000 });

  await text(page, '+ CAPTURE').click();
  await page.getByRole('textbox', { name: 'Capture' }).fill('Dentist tomorrow at 10am');
  await text(page, 'SAVE').click();
  await vis(page.getByRole('button', { name: 'settings' })).click();
  await text(page, 'SIGN OUT').click();
  await expect(emailInput).toBeVisible();

  // Use a deep link on a fresh page load and recover the saved capture after sign-in.
  await page.goto('/agenda');
  await emailInput.fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'SIGN IN', exact: true }).click();
  const dentist = vis(page.getByText(/dentist/i));
  await expect(dentist).toBeVisible({ timeout: 30_000 });

  if (process.env.INKPAGER_HOSTED === '1') {
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(dentist).toBeVisible({ timeout: 30_000 });
    } finally {
      await context.setOffline(false);
    }
  }

  // Exercise the spike with an own capture and triage the test signal through the live pipeline.
  await page.goto('/');
  await vis(page.getByRole('button', { name: 'settings' })).click();
  await text(page, 'AI SPIKE').click();
  await text(page, 'RUN CAPTURE').click();
  await expect(vis(page.getByText(/CAPTURE · (CLOUD|ON_DEVICE) · \d+ ms/))).toBeVisible({ timeout: 60_000 });
  await page.screenshot({ path: join(output, 'prod-spike.png') });
  await page.goBack();

  await text(page, 'SEND TEST SIGNAL').click();
  await text(page, 'BACK').click();
  await expect(vis(page.getByText(/▶\d /))).toBeVisible({ timeout: 90_000 });
  await text(page, 'WHY').click();
  await expect(vis(page.getByText(/Triage: (CLOUD|ON-DEVICE)/))).toBeVisible();
  await expect(vis(page.getByText(/Fallback:/))).toHaveCount(0);
  await page.screenshot({ path: join(output, 'prod-why.png') });
  await text(page, 'ACK').click();
  await expect(vis(page.getByText('NO NEW MSGS'))).toBeVisible();
});
