import { expect, test, type Locator, type Page } from '@playwright/test';
import { resolveTarget } from './target';

const SHOTS = 'test-results/design-page';
const MAX_POPUP_GAP = 16;

const IGNORED_CONSOLE = /Failed to load Clerk/;

/* Same rule as routes.spec: only first-party console errors count. Also records a declined cookie choice so the banner stays out of shots. */
async function consoleErrors(page: Page): Promise<string[]> {
  const origin = new URL(resolveTarget().baseURL).origin;
  const errors: string[] = [];
  await page.addInitScript(() => localStorage.setItem('agorabench-cookie-consent', 'denied'));
  page.on('console', (m) => {
    if (m.type() === 'error' && m.location().url.startsWith(origin) && !IGNORED_CONSOLE.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function gap(trigger: Locator, popup: Locator): Promise<number> {
  const a = await trigger.boundingBox();
  const b = await popup.boundingBox();
  if (!a || !b) throw new Error('missing bounding box');
  const dx = Math.max(0, a.x - (b.x + b.width), b.x - (a.x + a.width));
  const dy = Math.max(0, a.y - (b.y + b.height), b.y - (a.y + a.height));
  return Math.hypot(dx, dy);
}

test('/_design renders the new look without errors or sideways scroll', async ({ page }, info) => {
  const errors = await consoleErrors(page);
  await page.goto('/_design', { waitUntil: 'load' });
  await expect(page.locator('html')).toHaveAttribute('data-ui', 'new');
  await expect(page.getByRole('heading', { name: 'Colour' })).toBeVisible();
  await page.waitForTimeout(500);

  const scope = await page.evaluate(() => {
    const cs = getComputedStyle(document.documentElement);
    const probe = document.querySelector('[data-slot="card"]');
    return {
      border: cs.getPropertyValue('--border').trim().toLowerCase(),
      radius: cs.getPropertyValue('--radius-lg').trim(),
      cardRadius: probe ? getComputedStyle(probe).borderTopLeftRadius : null,
      bodyBackground: getComputedStyle(document.body).backgroundColor,
    };
  });
  console.log(`[${info.project.name}] /_design scope: ${JSON.stringify(scope)}`);
  expect(scope.border).toBe('#e6c48e');
  expect(scope.radius).toBe('0');
  expect(scope.cardRadius).toBe('0px');
  expect(scope.bodyBackground).toBe('rgb(20, 21, 24)');

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  const flagged = await page.locator('tr[data-flag="true"]').allInnerTexts();
  console.log(`[${info.project.name}] flagged contrast rows: ${flagged.length}${flagged.length ? `\n${flagged.map((r) => r.split('\t')[0]).join('\n')}` : ''}`);

  await page.screenshot({ path: `${SHOTS}/${info.project.name}.png`, fullPage: true });
  expect(errors).toEqual([]);
});

test('/_design popups open against their trigger', async ({ page }, info) => {
  const errors = await consoleErrors(page);
  await page.goto('/_design#overlays', { waitUntil: 'load' });
  await expect(page.locator('#demo-popover-trigger')).toBeVisible();
  await page.waitForTimeout(300);

  const cases: Array<{ name: string; trigger: string; popup: string; open: (t: Locator) => Promise<void> }> = [
    { name: 'popover', trigger: '#demo-popover-trigger', popup: '[data-slot="popover-content"]', open: (t) => t.click() },
    { name: 'tooltip', trigger: '#demo-tooltip-trigger', popup: '[data-slot="tooltip-content"]', open: (t) => t.hover() },
    { name: 'menu', trigger: '#demo-menu-trigger', popup: '[data-slot="dropdown-menu-content"]', open: (t) => t.click() },
    { name: 'select', trigger: '#demo-chamber', popup: '[data-slot="select-content"]', open: (t) => t.click() },
  ];

  for (const c of cases) {
    const trigger = page.locator(c.trigger);
    await trigger.scrollIntoViewIfNeeded();
    await c.open(trigger);
    const popup = page.locator(c.popup).first();
    await expect(popup).toBeVisible();
    await page.waitForTimeout(350);
    const distance = await gap(trigger, popup);
    console.log(`[${info.project.name}] ${c.name}: gap ${distance.toFixed(1)}px`);
    expect(distance, `${c.name} popup should sit against its trigger`).toBeLessThanOrEqual(MAX_POPUP_GAP);
    await page.screenshot({ path: `${SHOTS}/${info.project.name}-${c.name}.png` });
    await page.keyboard.press('Escape');
    await expect(popup).toBeHidden();
  }

  for (const name of ['dialog', 'sheet']) {
    const popup = page.locator(`[data-slot="${name}-content"]`);
    await page.locator(`#demo-${name}-trigger`).click();
    await expect(popup).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(popup).toBeHidden();
  }
  expect(errors).toEqual([]);
});

test('the new look leaves with the page; legacy pages keep their values', async ({ page }, info) => {
  await page.goto('/_design', { waitUntil: 'load' });
  await expect(page.locator('html')).toHaveAttribute('data-ui', 'new');
  await page.evaluate(() => {
    history.pushState({}, '', '/privacy');
    dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(page.locator('html')).not.toHaveAttribute('data-ui', /.*/);

  await page.goto('/court', { waitUntil: 'load' });
  await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => undefined);
  await page.locator('.border-border').first().waitFor();
  await page.locator('.rounded-lg').first().waitFor();
  const legacy = await page.evaluate(() => {
    const el = document.querySelector('.border-border');
    const rounded = document.querySelector('.rounded-lg');
    return {
      hasNew: document.documentElement.hasAttribute('data-ui'),
      border: el ? getComputedStyle(el).borderTopColor : null,
      bodyBackground: getComputedStyle(document.body).backgroundColor,
      radius: rounded ? getComputedStyle(rounded).borderTopLeftRadius : null,
      rootBorder: getComputedStyle(document.documentElement).getPropertyValue('--border').trim().toLowerCase(),
    };
  });
  console.log(`[${info.project.name}] /court coexistence: ${JSON.stringify(legacy)}`);
  expect(legacy.hasNew).toBe(false);
  expect(legacy.border).toBe('rgb(78, 80, 88)');
  expect(legacy.bodyBackground).toBe('rgb(26, 27, 30)');
  expect(legacy.radius).toBe('8px');
  expect(legacy.rootBorder).toBe('#4e5058');
});
