import { existsSync, readdirSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const tools = existsSync('studies') ? readdirSync('studies').filter((f) => f.endsWith('.html')) : [];

for (const path of ['index.html', ...tools.map((f) => `studies/${f}`)]) {
  test(`${path} opens cleanly, fits the screen and passes accessibility checks`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/${path}`);
    await expect(page.locator('h1')).not.toBeEmpty({ timeout: 20000 });
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize().width,
    );
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('looking ahead a year puts more licenses at risk', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('h1')).toHaveText(/of 12 licenses/);
  const count = async () => Number((await page.locator('h1').textContent()).match(/^\d+/)[0]);
  const before = await count();
  await page.locator('#ahead').fill('365');
  expect(await count()).toBeGreaterThan(before);
});
