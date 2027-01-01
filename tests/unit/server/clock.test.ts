// @vitest-environment node
import { describe, it, expect, afterAll, vi } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

const HOUR = 3_600_000;

const lastFired = vi.hoisted(() => ({ value: new Date('2026-12-17T10:00:00Z') as Date | null }));
const status = vi.hoisted(() => ({ isPaused: false, completed: 7 }));

vi.mock('@db/connection', () => {
  const c: Record<string, unknown> = {};
  for (const m of ['select', 'from', 'where']) c[m] = vi.fn(() => c);
  c.then = (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
    Promise.resolve([{ lastFiredAt: lastFired.value }]).then(res, rej);
  return { db: { select: vi.fn(() => c) } };
});
vi.mock('@core/server/jobs/agentTick.js', () => ({
  getSimulationStatus: vi.fn(async () => ({ ...status })),
}));
vi.mock('@core/server/runtimeConfig.js', () => ({
  getRuntimeConfig: () => ({ tickIntervalMs: HOUR }),
}));

import { computeClock } from '@core/server/routes/clock';

const last = new Date('2026-12-17T10:00:00Z');

describe('computeClock', () => {
  it('is live before the next tick is due', () => {
    const c = computeClock({ completed: 7, lastTickAt: last, intervalMs: HOUR, isPaused: false, now: new Date(last.getTime() + HOUR / 2) });
    expect(c).toEqual({ tick: 7, lastTickAt: last.toISOString(), intervalMs: HOUR, nextTickAt: new Date(last.getTime() + HOUR).toISOString(), state: 'live' });
  });

  it('is live while overdue by less than one interval', () => {
    const c = computeClock({ completed: 7, lastTickAt: last, intervalMs: HOUR, isPaused: false, now: new Date(last.getTime() + 1.5 * HOUR) });
    expect(c.state).toBe('live');
  });

  it('is late once now passes nextTickAt plus one interval', () => {
    const c = computeClock({ completed: 7, lastTickAt: last, intervalMs: HOUR, isPaused: false, now: new Date(last.getTime() + 2 * HOUR + 1) });
    expect(c.state).toBe('late');
  });

  it('paused wins over late', () => {
    const c = computeClock({ completed: 7, lastTickAt: last, intervalMs: HOUR, isPaused: true, now: new Date(last.getTime() + 9 * HOUR) });
    expect(c.state).toBe('paused');
  });

  it('has null timestamps before any tick has run', () => {
    const c = computeClock({ completed: 0, lastTickAt: null, intervalMs: HOUR, isPaused: false, now: last });
    expect(c).toMatchObject({ tick: 0, lastTickAt: null, nextTickAt: null, state: 'live' });
  });
});

describe('GET /clock', () => {
  const servers: Server[] = [];
  afterAll(() => { for (const s of servers) s.close(); });

  it('is public, cached 15s and returns the clock envelope', async () => {
    const router = (await import('@core/server/routes/clock')).default;
    const app = express();
    app.use(router);
    const server = app.listen(0);
    servers.push(server);
    await new Promise<void>((r) => server.once('listening', () => r()));
    const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/clock`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('public, max-age=15');
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data).toMatchObject({ tick: 7, intervalMs: HOUR, lastTickAt: '2026-12-17T10:00:00.000Z' });
  });
});
