// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { apiNotFound, spaFallback } from '@core/server/lib/notFound';

let server: Server;
let base: string;
let dir: string;

beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'notfound-'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<html>shell</html>');
  const app = express();
  app.get('/api/ok', (_req, res) => res.json({ success: true }));
  app.use('/api', apiNotFound);
  app.get('*', spaFallback(dir));
  server = app.listen(0);
  await new Promise<void>((r) => server.once('listening', () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('B16 real 404s', () => {
  it('leaves matched API routes alone', async () => {
    expect((await fetch(`${base}/api/ok`)).status).toBe(200);
  });

  it('unknown /api GET and POST return 404 JSON', async () => {
    for (const method of ['GET', 'POST']) {
      const res = await fetch(`${base}/api/nope`, { method });
      expect(res.status).toBe(404);
      expect(res.headers.get('content-type')).toMatch(/application\/json/);
      expect(await res.json()).toEqual({ success: false, error: 'Not found' });
    }
  });

  it('unknown page returns the shell with status 404', async () => {
    const res = await fetch(`${base}/no-such-page`);
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toMatch(/text\/html/);
    expect(await res.text()).toContain('shell');
  });

  it('known routes, including parameterised ones, return 200', async () => {
    expect((await fetch(`${base}/laws`)).status).toBe(200);
    expect((await fetch(`${base}/laws/not-a-real-id`)).status).toBe(200);
    expect((await fetch(`${base}/`)).status).toBe(200);
  });

  it('missing static assets return 404', async () => {
    expect((await fetch(`${base}/assets/missing.js`)).status).toBe(404);
  });
});
