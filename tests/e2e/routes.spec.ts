import { test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { HEIGHT_BUDGET_VIEWPORTS, ROUTES, readSampleIds, resolvePath } from './routes';
import { settle, type Failures } from './settle';
import { resolveTarget } from './target';

const STABILITY_WAIT_MS = 10_000;
const CAPTURE_VIEWPORTS = 2;
const SCROLL_TOP_TOLERANCE_PX = 24;
const QUIET_MS = 2_000;
const QUIET_MAX_MS = 20_000;
const IGNORED_CONSOLE = /Failed to load Clerk/;

function recordNetworkAndConsole(page: Page, origin: string, expected?: { path: string; status: number }) {
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];
  const documentStatuses: number[] = [];
  const isOwnDocument = (url: string) => expected !== undefined && new URL(url).origin === origin && new URL(url).pathname === expected.path;
  const firstParty = (url: string) => url === '' || new URL(url).origin === origin;
  page.on('console', (msg) => {
    if (msg.type() !== 'error' || !firstParty(msg.location().url) || IGNORED_CONSOLE.test(msg.text())) return;
    const ownLoadError =
      expected !== undefined &&
      isOwnDocument(msg.location().url) &&
      msg.text().includes(`Failed to load resource: the server responded with a status of ${expected.status}`);
    if (!ownLoadError) consoleErrors.push(msg.text().slice(0, 160));
  });
  page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message.slice(0, 160)}`));
  page.on('requestfailed', (req) => {
    const reason = req.failure()?.errorText ?? 'failed';
    if (reason.includes('ERR_ABORTED') || !firstParty(req.url())) return;
    failedRequests.push(`${req.method()} ${new URL(req.url()).pathname} ${reason}`);
  });
  page.on('response', (res) => {
    if (res.request().resourceType() === 'document' && isOwnDocument(res.url())) {
      documentStatuses.push(res.status());
      if (res.status() === expected?.status) return;
    }
    if (res.status() >= 400 && firstParty(res.url())) failedRequests.push(`${res.request().method()} ${new URL(res.url()).pathname} ${res.status()}`);
  });
  return { consoleErrors, failedRequests, documentStatuses };
}

const pageMetrics = (page: Page) =>
  page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    clientWidth: document.documentElement.clientWidth,
    scrollY: window.scrollY,
  }));

const sampleIds = readSampleIds();
const target = resolveTarget();

for (const route of ROUTES) {
  test(`${route.id} (${route.path})`, async ({ page }, info) => {
    const project = info.project.name;
    const url = resolvePath(route, sampleIds);
    const viewport = page.viewportSize();
    if (!viewport) throw new Error('viewport not set');
    const expected = route.expectedStatus === undefined ? undefined : { path: url, status: route.expectedStatus };
    const { consoleErrors, failedRequests, documentStatuses } = recordNetworkAndConsole(page, new URL(target.baseURL).origin, expected);

    await page.goto(url, { waitUntil: 'load' });
    await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => undefined);
    let first = await pageMetrics(page);
    for (let waited = 0, quiet = 0; waited < QUIET_MAX_MS && quiet < QUIET_MS; waited += 500) {
      await page.waitForTimeout(500);
      const now = await pageMetrics(page);
      quiet = now.scrollHeight === first.scrollHeight ? quiet + 500 : 0;
      first = now;
    }
    await page.waitForTimeout(STABILITY_WAIT_MS);
    const later = await pageMetrics(page);

    const failures: Failures = new Map();
    if (expected && documentStatuses[0] !== expected.status) failures.set('status', `document answered ${documentStatuses[0] ?? 'nothing'}, expected ${expected.status}`);
    if (first.scrollWidth > first.clientWidth + 1) {
      failures.set('overflow', `scrollWidth ${first.scrollWidth} > clientWidth ${first.clientWidth}`);
    }
    const budget = HEIGHT_BUDGET_VIEWPORTS[route.kind] * viewport.height;
    if (later.scrollHeight > budget) {
      failures.set('height-budget', `scrollHeight ${later.scrollHeight} > ${budget} (${HEIGHT_BUDGET_VIEWPORTS[route.kind]} viewports)`);
    }
    if (later.scrollHeight !== first.scrollHeight) {
      failures.set('height-stable', `scrollHeight ${first.scrollHeight} -> ${later.scrollHeight} over ${STABILITY_WAIT_MS / 1000}s`);
    }
    if (first.scrollY > SCROLL_TOP_TOLERANCE_PX) failures.set('scroll-top', `scrollY ${first.scrollY} after load`);
    if (consoleErrors.length > 0) failures.set('console-errors', `${consoleErrors.length}: ${consoleErrors[0]}`);
    if (failedRequests.length > 0) failures.set('failed-requests', `${failedRequests.length}: ${failedRequests[0]}`);

    const dir = path.join('test-results', 'overhaul', target.name, project);
    mkdirSync(dir, { recursive: true });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: path.join(dir, `${route.id}.png`),
      fullPage: true,
      animations: 'disabled',
      clip: { x: 0, y: 0, width: viewport.width, height: Math.min(CAPTURE_VIEWPORTS * viewport.height, later.scrollHeight) },
    });

    settle(route.id, project, failures);
  });
}
