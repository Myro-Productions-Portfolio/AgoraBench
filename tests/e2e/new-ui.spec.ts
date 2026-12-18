import { expect, test, type Page } from '@playwright/test';
import { lawsTotal } from './laws-total';

const ROWS = 'table[aria-label="Laws"] tbody tr';

async function open(page: Page, path: string): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('agorabench-cookie-consent', 'denied'));
  await page.goto(path, { waitUntil: 'load' });
}

const pagerText = (page: Page) => page.getByRole('navigation', { name: 'Pagination' }).locator('span[aria-live]');

async function lawsReady(page: Page): Promise<string> {
  const total = await lawsTotal(page);
  await open(page, '/laws?ui=new');
  await expect(page.getByRole('heading', { level: 1, name: 'Laws' })).toBeVisible();
  await expect(pagerText(page)).toHaveText(new RegExp(`^1–\\d+ of ${total}$`));
  return total;
}

async function scrollState(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const main = document.getElementById('main')!;
    const container = document.querySelector('[data-slot="table-container"]') as HTMLElement | null;
    const pager = document.querySelector('nav[aria-label="Pagination"]')!.getBoundingClientRect();
    return {
      rootScroll: root.scrollHeight - root.clientHeight,
      mainScroll: main.scrollHeight - main.clientHeight,
      rootX: root.scrollWidth - innerWidth,
      mainX: main.scrollWidth - main.clientWidth,
      tableY: container ? container.scrollHeight - container.clientHeight : null,
      tableX: container ? container.scrollWidth - container.clientWidth : null,
      pagerInViewport: pager.top >= 0 && pager.bottom <= innerHeight,
      rows: document.querySelectorAll('table[aria-label="Laws"] tbody tr').length,
    };
  });
}

test.describe('new /laws', () => {
  test('shows the heading, the total and the controls', async ({ page }) => {
    await lawsReady(page);
    await expect(page.getByLabel('Search laws')).toBeVisible();
    for (const name of ['All', 'In force', 'Expired']) {
      await expect(page.getByRole('button', { name: new RegExp(`^${name}`) }).first()).toBeVisible();
    }
    await expect(page.getByRole('button', { name: 'Previous page' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Next page' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Page 1', exact: true })).toHaveAttribute('aria-current', 'page');
    expect(await page.locator('table[aria-label="Laws"] thead tr').count()).toBe(1);
  });

  test('1440x900: nothing scrolls, 3+ rows, pager visible, table fits its panel', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop viewport only');
    await lawsReady(page);
    await expect(page.locator(ROWS).first()).toBeVisible();
    const s = await scrollState(page);
    expect(s.rootScroll, 'document scrolls').toBeLessThanOrEqual(1);
    expect(s.mainScroll, 'main#main scrolls').toBeLessThanOrEqual(1);
    expect(s.rows).toBeGreaterThanOrEqual(3);
    expect(s.pagerInViewport, 'pager inside the viewport').toBe(true);
    expect(s.tableX, 'table scrolls sideways at 1440').toBeLessThanOrEqual(1);
    expect(s.tableY, 'table scrolls vertically').toBeLessThanOrEqual(1);
  });

  test('1280x600: 3+ rows, table never scrolls inside its panel, body scrolls to the pager', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop viewport only');
    await page.setViewportSize({ width: 1280, height: 600 });
    await lawsReady(page);
    await expect(page.locator(ROWS).first()).toBeVisible();
    const s = await scrollState(page);
    expect(s.rows).toBeGreaterThanOrEqual(3);
    expect(s.tableY, 'table scrolls vertically').toBeLessThanOrEqual(1);
    expect(s.rootScroll, 'document scrolls').toBeLessThanOrEqual(1);
    await page.evaluate(() => {
      const m = document.getElementById('main')!;
      m.scrollTop = m.scrollHeight;
    });
    await expect(page.getByRole('navigation', { name: 'Pagination' })).toBeInViewport({ ratio: 1 });
  });

  test('390: no sideways page overflow', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'mobile viewport only');
    await lawsReady(page);
    await expect(page.locator(ROWS).first()).toBeVisible();
    const s = await scrollState(page);
    expect(s.rootX, 'document wider than the viewport').toBeLessThanOrEqual(0);
    expect(s.mainX, 'main#main wider than its box').toBeLessThanOrEqual(1);
  });

  test('search narrows the total, writes q to the URL and survives a reload', async ({ page }) => {
    const total = await lawsReady(page);
    await page.getByLabel('Search laws').fill('tax');
    await expect(page).toHaveURL(/[?&]q=tax\b/);
    await expect(pagerText(page)).not.toHaveText(new RegExp(`of ${total}$`));
    await expect(pagerText(page)).toHaveText(/^1–\d+ of [\d,]+$/);
    const narrowed = await pagerText(page).innerText();
    expect(Number(narrowed.split(' of ')[1]!.replace(/,/g, ''))).toBeLessThan(Number(total.replace(/,/g, '')));

    await page.reload({ waitUntil: 'load' });
    await expect(page.getByLabel('Search laws')).toHaveValue('tax');
    await expect(pagerText(page)).toHaveText(narrowed);
  });

  test('next page changes the rows and the count', async ({ page }) => {
    await lawsReady(page);
    const first = page.locator(ROWS).first().getByRole('link');
    await expect(first).toBeVisible();
    const before = await first.first().innerText();
    const count = await pagerText(page).innerText();
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page).toHaveURL(/[?&]page=2\b/);
    await expect(pagerText(page)).not.toHaveText(count);
    await expect(page.getByRole('button', { name: 'Page 2', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator(ROWS).first().getByRole('link').first()).not.toHaveText(before);
  });

  test('clicking a row lands on /laws/:id', async ({ page }) => {
    await lawsReady(page);
    const row = page.locator(ROWS).first();
    await expect(row.getByRole('link').first()).toBeVisible();
    await row.click({ position: { x: 2, y: 2 } });
    await expect(page).toHaveURL(/\/laws\/[^/?]+/);
  });

  test('the title link also lands on /laws/:id', async ({ page }) => {
    await lawsReady(page);
    const link = page.locator(ROWS).first().getByRole('link').first();
    const href = await link.getAttribute('href');
    expect(href).toMatch(/^\/laws\/[^/]+$/);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
  });
});

test.describe('new frame', () => {
  test('the skip link is the first Tab stop and moves focus to main#main', async ({ page }) => {
    await lawsReady(page);
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await expect(skip).toHaveAttribute('href', '#main');
    await page.keyboard.press('Enter');
    await expect(page.locator('main#main')).toBeFocused();
  });

  test('desktop shows the menu rail, the strip KPIs and the footer', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop viewport only');
    await lawsReady(page);
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open menu' })).toBeHidden();
    await expect(page.getByLabel('Page figures')).toBeVisible();
    await expect(page.locator('footer')).toBeVisible();
  });

  test('390: the burger opens a left menu, Tab stays inside, Escape returns focus', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'mobile viewport only');
    await lawsReady(page);
    const burger = page.getByRole('button', { name: 'Open menu' });
    await burger.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Menu' });
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(burger).toBeFocused();
  });
});

test.describe('new 404', () => {
  test('an unknown path renders the new 404 with one h1 and 9 section links', async ({ page, request }) => {
    const res = await request.get('/no-such-page?ui=new');
    expect(res.status()).toBe(404);
    expect(res.headers()['content-type'] ?? '').toContain('text/html');

    await open(page, '/no-such-page?ui=new');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("This page doesn't exist in the Republic's records.");
    await expect(page.getByRole('navigation', { name: 'Main sections' }).getByRole('link')).toHaveCount(9);
    await expect(page.locator('main#main')).toBeVisible();
    await expect(page.getByLabel('Page figures')).toBeVisible();
  });

  test('a section link leaves the 404', async ({ page }) => {
    await open(page, '/no-such-page?ui=new');
    await page.getByRole('navigation', { name: 'Main sections' }).getByRole('link', { name: 'Laws' }).click();
    await expect(page).toHaveURL(/\/laws$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Laws' })).toBeVisible();
  });

  test('the 404 does not scroll the page sideways', async ({ page }) => {
    await open(page, '/no-such-page?ui=new');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const s = await page.evaluate(() => {
      const m = document.getElementById('main')!;
      return { root: document.documentElement.scrollWidth - innerWidth, main: m.scrollWidth - m.clientWidth };
    });
    expect(s.root).toBeLessThanOrEqual(0);
    expect(s.main).toBeLessThanOrEqual(1);
  });
});
