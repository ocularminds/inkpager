import { expect, test, type Locator, type Page } from '@playwright/test';

const vis = (l: Locator) => l.filter({ visible: true }).first();
const text = (page: Page, t: string) => vis(page.getByText(t, { exact: true }));

/** E-ink mode on web (?eink=1): page keys turn list pages; the full-refresh flash never blocks interaction. */
test('eink: PageDown/PageUp page through tasks', async ({ page }) => {
  await page.goto('/?eink=1');
  await page.getByLabel('Email').fill(`k${Date.now()}@example.com`);
  await page.getByLabel('Password').fill('secret123');
  await page.getByText('CREATE ACCOUNT').click();
  await expect(vis(page.getByText('NO NEW MSGS'))).toBeVisible({ timeout: 30_000 });
  for (let i = 1; i <= 11; i++) {
    await text(page, '+ CAPTURE').click();
    await vis(page.getByRole('textbox', { name: 'Capture' })).fill(`todo: task number ${i}`);
    await text(page, 'SAVE').click();
  }
  await text(page, 'TASKS').click();
  await expect(vis(page.getByText('1/2'))).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('PageDown');
  await expect(vis(page.getByText('2/2'))).toBeVisible();
  await page.keyboard.press('PageUp');
  await expect(vis(page.getByText('1/2'))).toBeVisible();
});
