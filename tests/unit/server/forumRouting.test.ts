import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  forumThreads,
  agentMessages,
  pendingMentions,
  agentPolicyPositions,
  agentRelationships,
  activityEvents,
} from '@db/schema/index';

type Row = Record<string, unknown>;
type Handler = (table: unknown, keys: string[], whereParams: unknown[]) => Row[];

const state = vi.hoisted(() => ({
  handler: null as null | ((table: unknown, keys: string[], whereParams: unknown[]) => unknown[]),
  seen: [] as Array<{ table: unknown; keys: string[] }>,
}));

function collectParams(node: unknown, out: unknown[] = []): unknown[] {
  if (Array.isArray(node)) {
    node.forEach(n => collectParams(n, out));
  } else if (node && typeof node === 'object') {
    const o = node as Record<string, unknown>;
    if (Array.isArray(o.queryChunks)) collectParams(o.queryChunks, out);
    else if ('encoder' in o && 'value' in o) out.push(o.value);
  }
  return out;
}

vi.mock('@db/connection', () => ({
  db: {
    select: (fields: Record<string, unknown>) => {
      let table: unknown = null;
      let whereParams: unknown[] = [];
      const keys = Object.keys(fields);
      const builder: Record<string, unknown> = {};
      builder.from = (t: unknown) => { table = t; return builder; };
      builder.where = (w: unknown) => { whereParams = collectParams(w); return builder; };
      for (const m of ['innerJoin', 'orderBy', 'limit', 'groupBy']) builder[m] = () => builder;
      builder.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) => {
        state.seen.push({ table, keys });
        return Promise.resolve(state.handler!(table, keys, whereParams)).then(resolve, reject);
      };
      return builder;
    },
  },
}));

import {
  computeForumRouting,
  formatReplyThreadContext,
  resolveReplyParentId,
  type RouterAgent,
} from '@core/server/services/forumRouter';

const TICK_MS = 1_800_000;
const rc = {
  tickIntervalMs: TICK_MS,
  forumBaseSilenceWeight: 2,
  forumDecayHalfLifeTicks: 3,
  forumSilencePressureThreshold: 5,
  maxForumPostsPerAgentPerTick: 1,
} as unknown as Parameters<typeof computeForumRouting>[1];

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const ALIGNMENTS = [
  ...Array(12).fill('progressive'),
  ...Array(8).fill('conservative'),
  ...Array(8).fill('technocrat'),
  ...Array(8).fill('moderate'),
  ...Array(8).fill('libertarian'),
];
const CATEGORIES = ['economy', 'elections', 'legislation', 'party', 'policy'];

const routerAgents: RouterAgent[] = ALIGNMENTS.map((alignment, i) => ({
  id: `agent-${i}`,
  displayName: `Agent ${i}`,
  alignment,
  modelProvider: null,
  personality: null,
}));

const threadRows = Array.from({ length: 15 }, (_, i) => ({
  id: `thread-${i}`,
  title: `Thread ${i} about ${CATEGORIES[i % 5]}`,
  category: CATEGORIES[i % 5],
  authorId: `agent-${i * 2}`,
  replyCount: 0,
  lastActivityAt: new Date(Date.now() - i * 60_000),
  expiresAt: new Date(Date.now() + 86_400_000),
}));

const firstPost = (i: number) => ({
  id: `msg-${i}`,
  threadId: `thread-${i}`,
  authorId: `agent-${i * 2}`,
  authorName: `Agent ${i * 2}`,
  body: `Opening post ${i}`,
  createdAt: new Date(Date.now() - (1 + (i % 2)) * TICK_MS * 0.9),
});

const relRows = routerAgents.flatMap((a, i) =>
  Array.from({ length: 10 }, (_, k) => {
    const t = (i * 3 + k * 5 + 1) % 44;
    return { agentId: a.id, targetAgentId: `agent-${t}`, voteAlignment: (i + k) % 4 === 0 ? 0.3 : 0.75 };
  }).filter(r => r.agentId !== r.targetAgentId),
);

const policyRows = [
  { agentId: 'agent-0', category: 'economy', supportCount: 4, opposeCount: 1 },
  { agentId: 'agent-1', category: 'policy', supportCount: 1, opposeCount: 6 },
  { agentId: 'agent-2', category: 'elections', supportCount: 3, opposeCount: 3 },
];

const messageActivity = routerAgents.map((a, i) => ({
  agentId: a.id,
  lastAt: new Date(Date.now() - (2 + (i % 7)) * TICK_MS - 5_000),
}));

function productionHandler(table: unknown, keys: string[], params: unknown[]): Row[] {
  if (table === forumThreads) return threadRows;
  if (table === pendingMentions) return [];
  if (table === agentPolicyPositions) return policyRows;
  if (table === agentRelationships) return relRows;
  if (table === activityEvents) return [];
  if (table === agentMessages) {
    const has = (k: string) => keys.includes(k);
    const threadParam = params.find(p => typeof p === 'string' && p.startsWith('thread-')) as string | undefined;
    const idx = threadParam ? Number(threadParam.split('-')[1]) : 0;
    if (has('lastAt')) return messageActivity;
    if (has('n')) return [];
    if (has('threadId') && has('createdAt')) return threadRows.map((_, i) => firstPost(i));
    if (has('authorName')) {
      const p = firstPost(idx);
      return [{ id: p.id, body: p.body, authorName: p.authorName, authorId: p.authorId }];
    }
    if (keys.length === 1 && has('id')) return [{ id: `msg-${idx}` }];
  }
  throw new Error(`unhandled select on ${String((table as { _?: { name?: string } })?._?.name)} keys=${keys}`);
}

beforeEach(() => {
  state.seen = [];
  state.handler = productionHandler as Handler;
});

describe('computeForumRouting with production-shaped inputs', () => {
  it('routes a substantial share of agents to reply when activity comes from agent_messages', async () => {
    const threadIds = new Set(threadRows.map(t => t.id));
    let replies = 0;
    let total = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const decisions = await computeForumRouting(routerAgents, rc, { random: lcg(seed) });
      expect(decisions.size).toBe(44);
      let seedReplies = 0;
      for (const d of decisions.values()) {
        total++;
        if (d.action === 'reply') {
          replies++;
          seedReplies++;
          expect(threadIds.has(d.threadId)).toBe(true);
          expect(d.replyContext.recentPosts).toHaveLength(1);
        }
      }
      if (seed === 1) expect(seedReplies).toBeGreaterThan(0);
    }
    expect(replies / total).toBeGreaterThanOrEqual(0.15);
    expect(
      state.seen.some(s => s.table === agentMessages && s.keys.includes('lastAt')),
    ).toBe(true);
    expect(state.seen.some(s => s.table === activityEvents)).toBe(false);
  });

  it('carries real message ids into the reply context', async () => {
    const decisions = await computeForumRouting(routerAgents, rc, { random: lcg(7) });
    const reply = [...decisions.values()].find(d => d.action === 'reply');
    expect(reply).toBeDefined();
    if (reply?.action !== 'reply') return;
    const idx = Number(reply.threadId.split('-')[1]);
    expect(reply.replyContext.recentPosts.map(p => p.id)).toEqual([`msg-${idx}`]);
    expect(reply.replyContext.firstPostId).toBe(`msg-${idx}`);
  });
});

describe('resolveReplyParentId', () => {
  const ctx = {
    recentPosts: [
      { id: 'a-id', authorName: 'A', body: 'one', authorId: 'x' },
      { id: 'b-id', authorName: 'B', body: 'two', authorId: 'y' },
      { id: 'c-id', authorName: 'C', body: 'three', authorId: 'z' },
    ],
    firstPostId: 'first-id',
  };

  it('maps a valid number to that post id', () => {
    expect(resolveReplyParentId(ctx, 1)).toBe('a-id');
    expect(resolveReplyParentId(ctx, 3)).toBe('c-id');
  });

  it('accepts numeric strings in common shapes', () => {
    for (const raw of ['2', '#2', '[2]', 'post 2']) {
      expect(resolveReplyParentId(ctx, raw)).toBe('b-id');
    }
  });

  it('accepts an exact post id', () => {
    expect(resolveReplyParentId(ctx, 'c-id')).toBe('c-id');
  });

  it('falls back to the first post on anything invalid', () => {
    for (const raw of [0, -1, 99, 1.5, NaN, undefined, null, 'abc', '1 or 2', 'unknown-uuid']) {
      expect(resolveReplyParentId(ctx, raw)).toBe('first-id');
    }
  });

  it('returns null only when invalid and there is no first post', () => {
    expect(resolveReplyParentId({ ...ctx, firstPostId: null }, 99)).toBeNull();
    expect(resolveReplyParentId({ ...ctx, firstPostId: null }, 2)).toBe('b-id');
  });

  it('round-trips every number shown in the formatted thread context', () => {
    const lines = formatReplyThreadContext(ctx.recentPosts).split('\n');
    expect(lines).toHaveLength(3);
    ctx.recentPosts.forEach((p, i) => {
      const shown = Number(/^\[(\d+)\]/.exec(lines[i])![1]);
      expect(lines[i]).toBe(`[${i + 1}] ${p.authorName}: ${p.body}`);
      expect(resolveReplyParentId(ctx, shown)).toBe(p.id);
    });
  });
});
