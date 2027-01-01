import { describe, it, expect, vi } from 'vitest';

const stored = vi.hoisted(() => ({ values: [] as Array<{ config: Record<string, unknown> }>, loaded: undefined as unknown }));

vi.mock('@db/connection', () => {
  const chain: Record<string, unknown> = {};
  for (const m of ['select', 'from', 'where', 'insert']) chain[m] = () => chain;
  chain.limit = () => Promise.resolve(stored.loaded ? [{ config: stored.loaded }] : []);
  chain.values = (v: { config: Record<string, unknown> }) => { stored.values.push(v); return chain; };
  chain.onConflictDoUpdate = () => Promise.resolve();
  return { db: chain };
});

import { loadRuntimeConfig, updateRuntimeConfig, getRuntimeConfig } from '@core/server/runtimeConfig';

describe('maxForumPairReplyChain persistence', () => {
  it('defaults to 3, is stored by updateRuntimeConfig, and survives a reload from the DB row', async () => {
    expect((await loadRuntimeConfig()).maxForumPairReplyChain).toBe(3);

    await updateRuntimeConfig({ maxForumPairReplyChain: 6 });
    expect(getRuntimeConfig().maxForumPairReplyChain).toBe(6);
    const written = stored.values.at(-1)!.config;
    expect(written.maxForumPairReplyChain).toBe(6);

    stored.loaded = written;
    expect((await loadRuntimeConfig()).maxForumPairReplyChain).toBe(6);
  });
});
