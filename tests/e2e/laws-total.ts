import type { Page } from '@playwright/test';

/** The live total of laws, read from the API so the specs hold against any target. */
export async function lawsTotal(page: Page): Promise<string> {
  const res = await page.request.get('/api/laws?page=1&limit=1');
  const body = (await res.json()) as { meta: { total: number } };
  return body.meta.total.toLocaleString('en-US');
}
