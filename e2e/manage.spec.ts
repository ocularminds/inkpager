import { expect, test, type Locator, type Page } from '@playwright/test';

const vis = (l: Locator) => l.filter({ visible: true }).first();
const text = (page: Page, t: string) => vis(page.getByText(t, { exact: true }));
const box = (page: Page, name: string) => vis(page.getByRole('textbox', { name }));

/** Contacts (VIP) + rules (with TEST preview) + triage log, proving the server policy applies the user's rule. */
test('contacts, rules and triage log', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Email').fill(`m${Date.now()}@example.com`);
  await page.getByLabel('Password').fill('secret123');
  await page.getByText('CREATE ACCOUNT').click();
  await expect(vis(page.getByText('NO NEW MSGS'))).toBeVisible({ timeout: 30_000 });
  const settings = () => vis(page.getByRole('button', { name: 'settings' })).click();

  await settings();
  await text(page, 'CONTACTS').click();
  await box(page, 'Name').fill('Dana');
  await box(page, 'Emails (comma separated)').fill('dana@example.com');
  await vis(page.getByRole('button', { name: 'ADD CONTACT' })).click();
  await expect(vis(page.getByText('Dana · dana@example.com'))).toBeVisible({ timeout: 15_000 });
  await text(page, 'BACK').click();

  await text(page, 'RULES').click();
  await box(page, 'Contains').fill('dana');
  await text(page, 'P5').click();
  await vis(page.getByRole('button', { name: 'ADD RULE' })).click();
  await expect(vis(page.getByText('sender=dana → min P5'))).toBeVisible({ timeout: 15_000 });
  await box(page, 'Sample sender / app / text').fill('Dana');
  await expect(vis(page.getByText(/^P3 → P5 \(rule:sender dana:min5\)$/))).toBeVisible();
  await text(page, 'BACK').click();

  await text(page, 'SEND TEST SIGNAL').click(); // default sender "Dana", source capture
  await text(page, 'LOG').click();
  await expect(vis(page.getByText(/^P5 /))).toBeVisible({ timeout: 100_000 });
  await expect(vis(page.getByText(/^FALLBACK · DELIVERED/))).toBeVisible();
  // No Firebase AI Logic on the emulators: every page so far was triaged deterministically.
  await expect(vis(page.getByText('ON-DEVICE 0% · CLOUD 0% · DET 100%'))).toBeVisible();
  await page.screenshot({ path: 'e2e/out/log.png' });
});
