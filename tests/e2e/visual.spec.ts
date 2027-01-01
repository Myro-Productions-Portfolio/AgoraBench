import { expect, test } from '@playwright/test';
import { ROUTES, readSampleIds, resolvePath } from './routes';
import { resolveTarget } from './target';

const FROZEN_NOW = new Date('2026-12-16T12:00:00Z');
const CAPTURE_VIEWPORTS = 2;
const QUIET_MS = 2_000;
const QUIET_MAX_MS = 20_000;
const MAX_DIFF_PIXEL_RATIO = 0.01;

const sampleIds = readSampleIds();
const target = resolveTarget();

test.skip(target.name !== 'local', 'visual baselines run against the frozen local snapshot only');

for (const route of ROUTES) {
  test(`${route.id} (${route.path})`, async ({ page }) => {
    const viewport = page.viewportSize();
    if (!viewport) throw new Error('viewport not set');

    await page.clock.setFixedTime(FROZEN_NOW);
    await page.goto(resolvePath(route, sampleIds), { waitUntil: 'load' });
    await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => undefined);
    await page.evaluate(() => document.fonts.ready);

    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    let last = await height();
    for (let waited = 0, quiet = 0; waited < QUIET_MAX_MS && quiet < QUIET_MS; waited += 500) {
      await page.waitForTimeout(500);
      const now = await height();
      quiet = now === last ? quiet + 500 : 0;
      last = now;
    }
    await page.evaluate(() => window.scrollTo(0, 0));

    await expect(page).toHaveScreenshot(`${route.id}.png`, {
      fullPage: true,
      animations: 'disabled',
      caret: 'hide',
      clip: { x: 0, y: 0, width: viewport.width, height: Math.min(CAPTURE_VIEWPORTS * viewport.height, last) },
      maxDiffPixelRatio: MAX_DIFF_PIXEL_RATIO,
    });
  });
}
