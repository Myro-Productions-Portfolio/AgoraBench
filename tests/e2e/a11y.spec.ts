import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { lawsTotal } from './laws-total';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
}

test('new /laws has no serious or critical axe violations', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('agorabench-cookie-consent', 'denied'));
  const total = await lawsTotal(page);
  await page.goto('/laws?ui=new', { waitUntil: 'load' });
  await expect(page.getByRole('navigation', { name: 'Pagination' }).locator('span[aria-live]')).toHaveText(new RegExp(`^1–\\d+ of ${total}$`));
  await expect(page.locator('table[aria-label="Laws"] tbody tr').first()).toBeVisible();
  expect(await audit(page)).toEqual([]);
});

test('new 404 has no serious or critical axe violations', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('agorabench-cookie-consent', 'denied'));
  await page.goto('/no-such-page?ui=new', { waitUntil: 'load' });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await audit(page)).toEqual([]);
});
