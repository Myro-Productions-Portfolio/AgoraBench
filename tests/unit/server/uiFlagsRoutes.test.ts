// @vitest-environment node
import { describe, it, expect, afterAll, vi } from 'vitest';
import { getRuntimeConfig } from '@core/server/runtimeConfig';
import express from 'express';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

const insertValues = vi.fn();

vi.mock('@db/connection', () => {
  const chain = (rows: unknown[]) => {
    const c: Record<string, unknown> = {};
    for (const m of ['select', 'from', 'where', 'limit', 'orderBy', 'set', 'onConflictDoUpdate', 'returning']) {
      c[m] = vi.fn(() => c);
    }
    c.values = vi.fn((v: unknown) => { insertValues(v); return c; });
    c.then = (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => Promise.resolve(rows).then(res, rej);
    return c;
  };
  return { db: { select: vi.fn(() => chain([])), insert: vi.fn(() => chain([])), update: vi.fn(() => chain([])) } };
});

vi.mock('@core/server/middleware/auth.js', () => ({
  requireOwner: (_req: unknown, _res: unknown, next: () => void) => next(),
  requireAuth: (_req: unknown, _res: unknown, next: () => void) => next(),
  requireResearcher: (_req: unknown, _res: unknown, next: () => void) => next(),
}));

vi.mock('@core/server/jobs/agentTick.js', () => ({
  pauseSimulation: vi.fn(), resumeSimulation: vi.fn(), triggerManualTick: vi.fn(),
  getSimulationStatus: vi.fn(), changeTickInterval: vi.fn(), retryFailedJobs: vi.fn(),
}));
vi.mock('@core/server/jobs/aggeTick.js', () => ({ triggerManualAggeTick: vi.fn(), changeAggeTickInterval: vi.fn() }));

const servers: Server[] = [];
afterAll(() => { for (const s of servers) s.close(); });

async function boot() {
  const admin = (await import('@modules/admin/server/routes/admin')).default;
  const flags = (await import('@core/server/routes/uiFlags')).default;
  const app = express();
  app.use(express.json());
  app.use(admin);
  app.use(flags);
  const server = app.listen(0);
  await new Promise<void>((r) => server.once('listening', () => r()));
  servers.push(server);
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const post = (base: string, body: unknown) =>
  fetch(`${base}/admin/config`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

describe('uiFlags config', () => {
  it('merges per-page patches instead of replacing the object, and persists the merged value', async () => {
    const base = await boot();
    expect((await post(base, { uiFlags: { pages: { laws: 'new' } } })).status).toBe(200);
    const res = await post(base, { uiFlags: { pages: { 'not-found': 'new' } } });
    const json = await res.json();
    expect(json.data.uiFlags).toEqual({ pages: { laws: 'new', 'not-found': 'new' } });
    const persisted = insertValues.mock.calls.at(-1)?.[0] as { config: { uiFlags: unknown } };
    expect(persisted.config.uiFlags).toEqual({ pages: { laws: 'new', 'not-found': 'new' } });
  });

  it('rejects a bad mode or unknown page with 400 and leaves config unchanged', async () => {
    const base = await boot();
    const before = insertValues.mock.calls.length;
    const bad = await post(base, { uiFlags: { pages: { laws: 'maybe' } } });
    expect(bad.status).toBe(400);
    expect((await bad.json()).success).toBe(false);
    expect((await post(base, { uiFlags: { pages: { nope: 'new' } } })).status).toBe(400);
    expect((await post(base, { uiFlags: 'new' })).status).toBe(400);
    expect(insertValues.mock.calls.length).toBe(before);
    const got = await (await fetch(`${base}/ui-flags`)).json();
    expect(got.data.pages).toEqual({ laws: 'new', 'not-found': 'new' });
  });

  it('serves GET /ui-flags publicly with a 30s cache header', async () => {
    const base = await boot();
    const res = await fetch(`${base}/ui-flags`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('public, max-age=30');
    expect((await res.json()).success).toBe(true);
  });
});

describe('uiFlags config stored as an invalid value', () => {
  it('serves the default and still merges a patch when the stored uiFlags is null', async () => {
    const base = await boot();
    const stored = getRuntimeConfig() as unknown as { uiFlags: unknown };
    const saved = stored.uiFlags;
    stored.uiFlags = null;
    try {
      const got = await (await fetch(`${base}/ui-flags`)).json();
      expect(got.data).toEqual({ pages: {} });
      const res = await post(base, { uiFlags: { pages: { laws: 'new' } } });
      expect(res.status).toBe(200);
      expect((await res.json()).data.uiFlags).toEqual({ pages: { laws: 'new' } });
    } finally {
      stored.uiFlags = saved;
    }
  });
});
