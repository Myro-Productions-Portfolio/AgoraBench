import { test } from '@playwright/test';
import { settle, type Failures } from './settle';

test('unknown page path returns 404', async ({ request }, info) => {
  const res = await request.get('/no-such-page');
  const failures: Failures = new Map();
  if (res.status() !== 404) failures.set('status', `GET /no-such-page returned ${res.status()}`);
  settle('http-404-page', info.project.name, failures);
});

test('unknown api path returns a JSON 404', async ({ request }, info) => {
  const res = await request.get('/api/nope');
  const failures: Failures = new Map();
  const type = res.headers()['content-type'] ?? '';
  if (res.status() !== 404) failures.set('status', `GET /api/nope returned ${res.status()}`);
  if (!type.includes('application/json')) failures.set('content-type', `GET /api/nope content-type ${type || 'none'}`);
  settle('http-404-api', info.project.name, failures);
});
