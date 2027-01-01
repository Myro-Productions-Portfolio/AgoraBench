import { readFileSync } from 'fs';
import path from 'path';
import { PgDialect } from 'drizzle-orm/pg-core';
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
    delete: (table: unknown) => ({
      where: (condition: Parameters<PgDialect['sqlToQuery']>[0]) => {
        expect(table).toBe(pendingMentions);
        const { sql, params } = new PgDialect().sqlToQuery(condition);
        expect(sql).toContain('"pending_mentions"."id" in (');
        fx.mentions = fx.mentions.filter(m => !params.includes(m.id));
      },
    }),
    select: (fields: Record<string, unknown>) => selectBuilder(fields),
    selectDistinctOn: (on: unknown[], fields: Record<string, unknown>) => {
      expect(on).toEqual([agentMessages.threadId]);
      const builder = selectBuilder(fields);
      builder.orderBy = (...cols: Parameters<PgDialect['sqlToQuery']>[0][]) => {
        expect(cols[0]).toBe(agentMessages.threadId);
        expect(new PgDialect().sqlToQuery(cols[1]).sql).toBe('"agent_messages"."created_at" desc');
        return builder;
      };
      return builder;
    },
  },
}));

function selectBuilder(fields: Record<string, unknown>): Record<string, unknown> {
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
}

import {
  computeForumRouting,
  deletePendingMentions,
  formatReplyThreadContext,
  resolveReplyParentId,
  extractMentionedAgents,
  buildReplyChain,
  pairExchangeDepth,
  mentionTriggerLine,
  mentionRepliesFirst,
  type RouterAgent,
} from '@core/server/services/forumRouter';

const TICK_MS = 1_800_000;
const rc = {
  tickIntervalMs: TICK_MS,
  forumBaseSilenceWeight: 2,
  forumDecayHalfLifeTicks: 3,
  forumSilencePressureThreshold: 5,
  maxForumPostsPerAgentPerTick: 1,
  maxForumPairReplyChain: 3,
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

const fx = {
  threadPosts: {} as Record<string, Row[]>,
  mentions: [] as Row[],
};

const defaultThreadPosts = (idx: number): Row[] => {
  const p = firstPost(idx);
  return [{
    id: p.id, parentId: null, authorId: p.authorId, type: 'forum_post',
    body: p.body, createdAt: p.createdAt, authorName: p.authorName,
  }];
};

const newestPost = (threadId: string, idx: number): Row =>
  [...(fx.threadPosts[threadId] ?? defaultThreadPosts(idx))]
    .sort((a, b) => (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime())
    .pop()!;

function productionHandler(table: unknown, keys: string[], params: unknown[]): Row[] {
  if (table === forumThreads) return threadRows;
  if (table === pendingMentions) {
    expect(keys).toContain('id');
    return fx.mentions;
  }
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
    if (keys.join() === 'threadId,authorId') {
      return threadRows.map((t, i) => ({ threadId: t.id, authorId: newestPost(t.id, i).authorId }));
    }
    if (has('parentId')) return fx.threadPosts[threadParam ?? ''] ?? defaultThreadPosts(idx);
  }
  throw new Error(`unhandled select on ${String((table as { _?: { name?: string } })?._?.name)} keys=${keys}`);
}

beforeEach(() => {
  state.seen = [];
  fx.threadPosts = {};
  fx.mentions = [];
  state.handler = productionHandler as Handler;
});

describe('computeForumRouting with production-shaped inputs', () => {
  it('routes a substantial share of agents to reply when activity comes from agent_messages', async () => {
    const threadIds = new Set(threadRows.map(t => t.id));
    let replies = 0;
    let total = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const { decisions } = await computeForumRouting(routerAgents, rc, { random: lcg(seed) });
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
    const { decisions } = await computeForumRouting(routerAgents, rc, { random: lcg(7) });
    const reply = [...decisions.values()].find(d => d.action === 'reply');
    expect(reply).toBeDefined();
    if (reply?.action !== 'reply') return;
    const idx = Number(reply.threadId.split('-')[1]);
    expect(reply.replyContext.pendingMentionId).toBeNull();
    expect(reply.replyContext.recentPosts.map(p => p.id)).toEqual([`msg-${idx}`]);
    expect(reply.replyContext.firstPostId).toBe(`msg-${idx}`);
  });
});

describe('optional replies never target the agent\'s own newest post', () => {
  const post = (id: string, parentId: string | null, n: number, ticksAgo: number) => ({
    id, parentId, authorId: `agent-${n}`, authorName: `Agent ${n}`,
    type: parentId ? 'forum_reply' : 'forum_post', body: `body ${id}`,
    createdAt: new Date(Date.now() - ticksAgo * TICK_MS),
  });

  it('skips those threads, including ones quiet for longer than the recent-post window', async () => {
    threadRows.forEach((t, i) => {
      fx.threadPosts[t.id] = [post(`op-${i}`, null, 40, 9), post(`re-${i}`, `op-${i}`, i % 2, 8)];
    });
    let own = 0;
    let replies = 0;
    let opAuthorReplies = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const { decisions } = await computeForumRouting(routerAgents, rc, { random: lcg(seed) });
      for (const [agentId, d] of decisions) {
        if (d.action !== 'reply') continue;
        replies++;
        expect(d.replyContext.threadTitle).toBe(d.thread.title);
        if (agentId === 'agent-40') opAuthorReplies++;
        if (newestPost(d.threadId, 0).authorId === agentId) own++;
      }
    }
    expect(replies).toBeGreaterThan(0);
    expect(opAuthorReplies).toBeGreaterThan(0);
    expect(own).toBe(0);
  });

  it('finds the newest authors with one query per routing run', async () => {
    await computeForumRouting(routerAgents, rc, { random: lcg(1) });
    expect(state.seen.filter(s => s.keys.join() === 'threadId,authorId')).toHaveLength(1);
  });

  it('still forces a mention reply when the newest post is the agent\'s own', async () => {
    fx.threadPosts['thread-0'] = [post('op', null, 0, 1), post('mine', 'op', 5, 0.2)];
    fx.mentions = [{
      id: 'm', mentionedAgentId: 'agent-5', threadId: 'thread-0', mentionerName: 'Agent 0',
      createdAt: new Date(Date.now() - 0.9 * TICK_MS),
    }];
    const { decisions } = await computeForumRouting(routerAgents, rc, { random: lcg(1) });
    const d = decisions.get('agent-5');
    expect(d?.action === 'reply' && d.replyContext.mentionPostId).toBe('op');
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
    mentionPostId: null,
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

describe('resolveReplyParentId on a mention-forced context', () => {
  const posts = [
    { id: 'op', authorName: 'A', body: 'x', authorId: 'a' },
    { id: 'm', authorName: 'B', body: 'y', authorId: 'b' },
  ];
  it('falls back to the mention post, not the OP', () => {
    const ctx = { recentPosts: posts, firstPostId: 'op', mentionPostId: 'm' };
    expect(resolveReplyParentId(ctx, 'nonsense')).toBe('m');
    expect(resolveReplyParentId(ctx, 1)).toBe('op');
  });
  it('falls back to the OP when nothing was mentioned', () => {
    expect(resolveReplyParentId({ recentPosts: posts, firstPostId: 'op', mentionPostId: null }, undefined)).toBe('op');
  });
});

describe('extractMentionedAgents', () => {
  const cands = [
    { id: '1', displayName: 'Sam' },
    { id: '2', displayName: 'Sam Lee' },
    { id: '3', displayName: 'Sable Chen' },
    { id: '4', displayName: 'Bob' },
    { id: 'self', displayName: 'Me Myself' },
  ];
  const names = (r: Array<{ displayName: string }>) => r.map(x => x.displayName);

  it('matches multi-word names case-insensitively, in body order', () => {
    expect(names(extractMentionedAgents('hi @sable chen and @BOB!', cands, 'self'))).toEqual(['Sable Chen', 'Bob']);
  });
  it('prefers the longest name and respects the trailing boundary', () => {
    expect(names(extractMentionedAgents('@Sam Lee agrees', cands, 'self'))).toEqual(['Sam Lee']);
    expect(names(extractMentionedAgents('@Sam Leeway said', cands, 'self'))).toEqual(['Sam']);
    expect(names(extractMentionedAgents('@Sam, thoughts?', cands, 'self'))).toEqual(['Sam']);
    expect(names(extractMentionedAgents('@Samuel', cands, 'self'))).toEqual([]);
  });
  it('ignores an @ glued to a preceding word character', () => {
    expect(extractMentionedAgents('bob@Sable Chen', cands, 'self')).toEqual([]);
    expect(names(extractMentionedAgents('(@Bob)', cands, 'self'))).toEqual(['Bob']);
  });
  it('skips self and dedupes', () => {
    expect(names(extractMentionedAgents('@Me Myself @Bob @bob', cands, 'self'))).toEqual(['Bob']);
  });
  it('unions LLM names after body mentions, ignoring unknown or malformed entries', () => {
    const r = extractMentionedAgents('@Bob first', cands, 'self', ['@Sable Chen', 'bob', 'sam', 'Nobody', 7, null]);
    expect(names(r)).toEqual(['Bob', 'Sable Chen', 'Sam']);
    expect(extractMentionedAgents('none', cands, 'self', 'Bob')).toEqual([]);
    expect(names(extractMentionedAgents('none', cands, 'self', ['Me Myself']))).toEqual([]);
  });
});

describe('buildReplyChain', () => {
  const t = (n: number) => new Date(1_700_000_000_000 + n * 1000);
  const post = (id: string, parentId: string | null, n: number) => ({ id, parentId, createdAt: t(n) });
  const posts = [
    post('op', null, 0),
    post('r1', 'op', 1),
    post('x', 'op', 2),
    post('r2', 'r1', 3),
    post('r3', 'r2', 4),
    post('r4', 'r3', 5),
    post('r5', 'r4', 6),
  ];
  const ids = (xs: Array<{ id: string }>) => xs.map(x => x.id);

  it('orders OP to target with the OP once, skipping sibling branches', () => {
    const { chain, omittedCount } = buildReplyChain(posts, 'r3', 10);
    expect(ids(chain)).toEqual(['op', 'r1', 'r2', 'r3']);
    expect(omittedCount).toBe(0);
  });
  it('trims from the middle keeping the OP and the last limit-1 posts', () => {
    const { chain, omittedCount, full } = buildReplyChain(posts, 'r5', 4);
    expect(ids(chain)).toEqual(['op', 'r3', 'r4', 'r5']);
    expect(omittedCount).toBe(2);
    expect(ids(full)).toEqual(['op', 'r1', 'r2', 'r3', 'r4', 'r5']);
  });
  it('returns just the OP when the target is the OP', () => {
    expect(ids(buildReplyChain(posts, 'op', 4).chain)).toEqual(['op']);
  });
  it('stops at a broken parent link but still prepends the OP', () => {
    const broken = [post('op', null, 0), post('orphan', 'missing', 1), post('child', 'orphan', 2)];
    expect(ids(buildReplyChain(broken, 'child', 4).chain)).toEqual(['op', 'orphan', 'child']);
    const noParent = [post('op', null, 0), post('loose', null, 1)];
    expect(ids(buildReplyChain(noParent, 'loose', 4).chain)).toEqual(['op', 'loose']);
  });
  it('handles an empty thread and an unknown target', () => {
    expect(buildReplyChain([], 'x', 4).chain).toEqual([]);
    expect(ids(buildReplyChain(posts, 'nope', 4).chain)).toEqual(['op']);
  });
});

describe('formatReplyThreadContext omitted marker and mention line', () => {
  const posts = [
    { id: 'a', authorName: 'A', body: 'one', authorId: 'a' },
    { id: 'b', authorName: 'B', body: 'two', authorId: 'b' },
    { id: 'c', authorName: 'C', body: 'three', authorId: 'c' },
  ];
  it('puts the marker after [1] without shifting numbering', () => {
    expect(formatReplyThreadContext(posts, 2).split('\n')).toEqual([
      '[1] A: one',
      '  (… 2 earlier replies in this chain omitted)',
      '[2] B: two',
      '[3] C: three',
    ]);
  });
  it('names the mentioning post by its shown number', () => {
    const ctx = { isMentioned: true, mentionerName: 'B', mentionPostId: 'b', recentPosts: posts };
    expect(mentionTriggerLine(ctx)).toBe('B mentioned you in post [2] — respond to it directly. ');
    expect(mentionTriggerLine({ ...ctx, mentionPostId: 'gone' })).toBe('B mentioned you in this thread — respond to them directly. ');
    expect(mentionTriggerLine({ ...ctx, isMentioned: false })).toBe('');
  });
});

describe('pairExchangeDepth', () => {
  const r = (authorId: string) => ({ authorId, type: 'forum_reply' });
  const op = (authorId: string) => ({ authorId, type: 'forum_post' });

  it('counts the trailing alternating run and never the OP', () => {
    expect(pairExchangeDepth([op('b'), r('a'), r('b'), r('a')], 'a', 'b')).toBe(3);
    expect(pairExchangeDepth([op('a')], 'a', 'b')).toBe(0);
  });
  it('stops at a third-party post', () => {
    expect(pairExchangeDepth([op('a'), r('b'), r('c'), r('a'), r('b')], 'a', 'b')).toBe(1);
  });
  it('stops when the same author posts twice in a row', () => {
    expect(pairExchangeDepth([op('b'), r('a'), r('a'), r('b'), r('a')], 'a', 'b')).toBe(2);
  });
  it('does not count a first reply to an OP by someone outside the pair', () => {
    expect(pairExchangeDepth([op('c'), r('a'), r('b'), r('a')], 'a', 'b')).toBe(2);
  });
});

describe('forced mention replies', () => {
  const T0 = Date.now() - 600_000;
  const at = (n: number) => new Date(T0 + n * 10_000);
  const row = (id: string, parentId: string | null, authorId: string, authorName: string, type: string, n: number) => ({
    id, parentId, authorId, authorName, type, body: `body ${id}`, createdAt: at(n),
  });
  const mentionRow = (n: number) => ({
    id: `mention-${n}`, mentionedAgentId: 'agent-5', threadId: 'thread-0', mentionerName: 'Agent 0', createdAt: at(n),
  });

  it('targets the mentioners latest post at or before the mention, not a later one', async () => {
    fx.threadPosts['thread-0'] = [
      row('op', null, 'agent-0', 'Agent 0', 'forum_post', 0),
      row('r1', 'op', 'agent-5', 'Agent 5', 'forum_reply', 1),
      row('r2', 'r1', 'agent-0', 'Agent 0', 'forum_reply', 2),
      row('r3', 'r2', 'agent-3', 'Agent 3', 'forum_reply', 4),
      row('r4', 'r3', 'agent-0', 'Agent 0', 'forum_reply', 5),
    ];
    fx.mentions = [mentionRow(2.5)];
    const { decisions, exhaustedMentionIds } = await computeForumRouting(routerAgents, rc, { random: lcg(3) });
    const d = decisions.get('agent-5');
    expect(exhaustedMentionIds).toEqual([]);
    expect(d?.action).toBe('reply');
    if (d?.action !== 'reply') return;
    expect(d.threadId).toBe('thread-0');
    expect(d.replyContext.mentionPostId).toBe('r2');
    expect(d.replyContext.isMentioned).toBe(true);
    expect(d.replyContext.recentPosts.map(p => p.id)).toEqual(['op', 'r1', 'r2']);
    expect(d.replyContext.firstPostId).toBe('op');
    expect(mentionTriggerLine(d.replyContext)).toContain('post [3]');
    expect(resolveReplyParentId(d.replyContext, 'garbage')).toBe('r2');
  });

  it('forces the reply when the pair run is below the cap', async () => {
    fx.threadPosts['thread-0'] = [
      row('op', null, 'agent-0', 'Agent 0', 'forum_post', 0),
      row('r1', 'op', 'agent-5', 'Agent 5', 'forum_reply', 1),
      row('r2', 'r1', 'agent-0', 'Agent 0', 'forum_reply', 2),
    ];
    fx.mentions = [mentionRow(2.5)];
    const { decisions, exhaustedMentionIds } = await computeForumRouting(routerAgents, rc, { random: lcg(11) });
    expect(exhaustedMentionIds).toEqual([]);
    const d = decisions.get('agent-5');
    expect(d?.action === 'reply' && d.threadId).toBe('thread-0');
  });

  it('keeps a second mention routable if a capped pair shares its thread and the reply fails', async () => {
    fx.threadPosts['thread-0'] = [
      row('op', null, 'agent-5', 'Agent 5', 'forum_post', 0),
      row('r1', 'op', 'agent-0', 'Agent 0', 'forum_reply', 1),
      row('r2', 'r1', 'agent-5', 'Agent 5', 'forum_reply', 2),
      row('r3', 'r2', 'agent-0', 'Agent 0', 'forum_reply', 3),
      row('other', 'op', 'agent-3', 'Agent 3', 'forum_reply', 4),
    ];
    const capped = mentionRow(3.5);
    const other = { ...mentionRow(4.5), mentionerName: 'Agent 3' };
    fx.mentions = [capped, other];
    const routed = await computeForumRouting(routerAgents, rc, { random: lcg(11) });
    expect(routed.exhaustedMentionIds).toEqual([capped.id]);
    await deletePendingMentions(routed.exhaustedMentionIds);
    expect(fx.mentions).toEqual([other]);

    // A skipped or failed reply never reaches the successful delivery cleanup.
    const retry = await computeForumRouting(routerAgents, rc, { random: lcg(11) });
    const d = retry.decisions.get('agent-5');
    expect(d?.action).toBe('reply');
    if (d?.action !== 'reply') return;
    expect(d.replyContext.mentionPostId).toBe('other');
    expect(d.replyContext.pendingMentionId).toBe(other.id);

    // A new mention can arrive while the reply is being generated.
    const newer = mentionRow(5);
    fx.mentions.push(newer);
    await deletePendingMentions([d.replyContext.pendingMentionId!]);
    expect(fx.mentions).toEqual([newer]);
  });

  it('does not force and reports the mention as exhausted when the run reaches the cap', async () => {
    fx.threadPosts['thread-0'] = [
      row('op', null, 'agent-5', 'Agent 5', 'forum_post', 0),
      row('r1', 'op', 'agent-0', 'Agent 0', 'forum_reply', 1),
      row('r2', 'r1', 'agent-5', 'Agent 5', 'forum_reply', 2),
      row('r3', 'r2', 'agent-0', 'Agent 0', 'forum_reply', 3),
    ];
    fx.mentions = [mentionRow(3.5)];
    const { exhaustedMentionIds } = await computeForumRouting(routerAgents, rc, { random: lcg(11) });
    expect(exhaustedMentionIds).toEqual(['mention-3.5']);
  });
});

describe('mentionRepliesFirst', () => {
  const d = (id: string, isMentioned: boolean) => ({ id, replyContext: { isMentioned } });

  it('moves mention replies to the front and keeps order within each group', () => {
    const input = [d('a', false), d('b', true), d('c', false), d('e', true), d('f', false)];
    expect(mentionRepliesFirst(input).map(x => x.id)).toEqual(['b', 'e', 'a', 'c', 'f']);
    expect(input.map(x => x.id)).toEqual(['a', 'b', 'c', 'e', 'f']);
  });

  it('is applied before the Phase 17 reply cap', () => {
    const src = readFileSync(path.resolve(__dirname, '../../../src/core/server/jobs/agentTick.ts'), 'utf8');
    expect(src).toContain('mentionRepliesFirst(replyDecisions).slice(0, maxReplies)');
  });
});
