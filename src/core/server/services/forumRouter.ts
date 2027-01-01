/**
 * Forum Routing Engine (Dynamic Weight Engine 4)
 *
 * Replaces flat 12%/70% ambient/mention reply rolls and random thread selection
 * with a scored routing system. Each agent gets a per-thread affinity score,
 * relationship heat score, and saturation penalty. The final decision is sampled
 * via softmax — not argmax — so variance comes from sampling, not weights.
 */

import { db } from '@db/connection';
import {
  agentMessages,
  forumThreads,
  pendingMentions,
  agentRelationships,
  agentPolicyPositions,
  agents,
} from '@db/schema/index';
import { eq, and, gt, asc, desc, inArray, max, sql } from 'drizzle-orm';
import type { getRuntimeConfig } from '../runtimeConfig.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface RouterAgent {
  id: string;
  displayName: string;
  alignment: string | null;
  modelProvider: string | null;
  personality: string | null;
  personalityMod?: string | null;
  model?: string | null;
  temperature?: string | null;
  ownerUserId?: string | null;
  bio?: string | null;
  approvalRating?: number | null;
}

export interface RouterThread {
  id: string;
  title: string;
  category: string;
  authorId: string | null;
  replyCount: number;
  lastActivityAt: Date;
  expiresAt: Date;
}

export interface ReplyContext {
  threadTitle: string;
  threadCategory: string;
  recentPosts: Array<{ id: string; authorName: string; body: string; authorId: string }>;
  firstPostId: string | null;
  mentionPostId: string | null;
  pendingMentionId: string | null;
  omittedCount: number;
  isMentioned: boolean;
  mentionerName: string | null;
  postCount: number;
  relationshipHints: Array<{
    authorName: string;
    alignment: 'ally' | 'opponent' | 'neutral';
    voteAlignment: number;
  }>;
  otherActiveThreadTitles: string[];
}

export interface ThreadPost {
  id: string;
  parentId: string | null;
  authorId: string;
  authorName: string;
  type: string;
  body: string;
  createdAt: Date;
}

export interface PendingMention {
  id: string;
  threadId: string;
  mentionerName: string | null;
  createdAt: Date;
}

export interface RoutingResult {
  decisions: Map<string, RoutingDecision>;
  exhaustedMentionIds: string[];
}

export type RoutingDecision =
  | { action: 'post'; category: string }
  | { action: 'reply'; threadId: string; thread: RouterThread; replyContext: ReplyContext }
  | { action: 'silent' };

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ALIGNMENT_CATEGORY_BIAS: Record<string, string[]> = {
  progressive:  ['policy', 'elections', 'economy', 'legislation', 'party'],
  conservative: ['economy', 'policy', 'legislation', 'party', 'elections'],
  technocrat:   ['legislation', 'policy', 'economy', 'elections', 'party'],
  libertarian:  ['economy', 'policy', 'party', 'legislation', 'elections'],
  moderate:     ['legislation', 'elections', 'policy', 'economy', 'party'],
};

const W_AFFINITY = 1.0;
const W_RELATIONSHIP_HEAT = 1.8;
const W_SATURATION = -2.5;
// W_MENTION_DEBT is handled via the forced-reply path rather than as a score addend

const MAX_ACTIVE_THREADS = 15;
const REPLY_CONTEXT_POST_LIMIT = 4;
const OTHER_THREAD_TITLE_LIMIT = 5;

// ---------------------------------------------------------------------------
// Softmax sampler
// ---------------------------------------------------------------------------

function softmaxSample(
  scores: number[],
  temperature = 0.7,
  rng: () => number = Math.random,
): number {
  const maxScore = Math.max(...scores);
  const exps = scores.map(s => Math.exp((s - maxScore) / temperature));
  const sum = exps.reduce((a, b) => a + b, 0);
  const probs = exps.map(e => e / sum);
  let r = rng();
  for (let i = 0; i < probs.length; i++) {
    r -= probs[i];
    if (r <= 0) return i;
  }
  return probs.length - 1;
}

// ---------------------------------------------------------------------------
// Reply parent resolution
// ---------------------------------------------------------------------------

export function formatReplyThreadContext(
  recentPosts: Array<{ authorName: string; body: string }>,
  omittedCount = 0,
): string {
  const lines = recentPosts.map((p, i) => `[${i + 1}] ${p.authorName}: ${p.body}`);
  if (omittedCount > 0 && lines.length > 1) {
    lines.splice(1, 0, `  (… ${omittedCount} earlier replies in this chain omitted)`);
  }
  return lines.join('\n');
}

export function mentionTriggerLine(
  ctx: Pick<ReplyContext, 'isMentioned' | 'mentionerName' | 'mentionPostId' | 'recentPosts'>,
): string {
  if (!ctx.isMentioned) return '';
  const idx = ctx.recentPosts.findIndex(p => p.id === ctx.mentionPostId);
  return idx >= 0
    ? `${ctx.mentionerName} mentioned you in post [${idx + 1}] — respond to it directly. `
    : `${ctx.mentionerName} mentioned you in this thread — respond to them directly. `;
}

export function resolveReplyParentId(
  ctx: Pick<ReplyContext, 'recentPosts' | 'firstPostId' | 'mentionPostId'>,
  raw: unknown,
): string | null {
  const { recentPosts } = ctx;
  const byIndex = (n: number): string | null =>
    Number.isInteger(n) && n >= 1 && n <= recentPosts.length ? recentPosts[n - 1].id : null;

  let resolved: string | null = null;
  if (typeof raw === 'number') {
    resolved = byIndex(raw);
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (recentPosts.some(p => p.id === trimmed)) {
      resolved = trimmed;
    } else {
      const nums = trimmed.match(/\d+/g);
      if (nums && nums.length === 1) resolved = byIndex(Number(nums[0]));
    }
  }
  return resolved ?? ctx.mentionPostId ?? ctx.firstPostId;
}

// ---------------------------------------------------------------------------
// Mentions
// ---------------------------------------------------------------------------

const isWordChar = (c: string) => /\w/.test(c);
const isLetterOrDigit = (c: string) => /[\p{L}\p{N}]/u.test(c);

export function extractMentionedAgents(
  body: string,
  candidates: Array<{ id: string; displayName: string }>,
  selfId: string,
  llmNames: unknown = [],
): Array<{ id: string; displayName: string }> {
  const byLength = [...candidates].sort((a, b) => b.displayName.length - a.displayName.length);
  const found: Array<{ id: string; displayName: string }> = [];
  const add = (c: { id: string; displayName: string }) => {
    if (c.id !== selfId && !found.some(f => f.id === c.id)) found.push(c);
  };

  for (let i = 0; i < body.length; i++) {
    if (body[i] !== '@' || (i > 0 && isWordChar(body[i - 1]))) continue;
    for (const c of byLength) {
      const end = i + 1 + c.displayName.length;
      if (body.slice(i + 1, end).toLowerCase() !== c.displayName.toLowerCase()) continue;
      if (end < body.length && isLetterOrDigit(body[end])) continue;
      add(c);
      i = end - 1;
      break;
    }
  }

  if (Array.isArray(llmNames)) {
    for (const raw of llmNames) {
      if (typeof raw !== 'string') continue;
      const name = raw.trim().replace(/^@/, '').trim().toLowerCase();
      const match = candidates.find(c => c.displayName.toLowerCase() === name);
      if (match) add(match);
    }
  }
  return found;
}

// ---------------------------------------------------------------------------
// Reply chain
// ---------------------------------------------------------------------------

type ChainPost = { id: string; parentId: string | null; createdAt: Date };

export function buildReplyChain<T extends ChainPost>(
  posts: T[],
  targetId: string | null,
  limit: number,
): { chain: T[]; full: T[]; omittedCount: number } {
  const sorted = [...posts].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const op = sorted[0];
  if (!op) return { chain: [], full: [], omittedCount: 0 };

  const byId = new Map(posts.map(p => [p.id, p]));
  const path: T[] = [];
  const seen = new Set<string>();
  let cur = targetId ? byId.get(targetId) : undefined;
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    path.push(cur);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  path.reverse();

  const full = [op, ...path.filter(p => p.id !== op.id)];
  if (full.length <= limit) return { chain: full, full, omittedCount: 0 };
  const tail = limit > 1 ? full.slice(-(limit - 1)) : [];
  return { chain: [op, ...tail], full, omittedCount: full.length - 1 - tail.length };
}

// A single agent can have several independent mentions in the same thread.
export async function deletePendingMentions(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await db.delete(pendingMentions).where(inArray(pendingMentions.id, ids));
}

export function pickReplyTargetId(
  posts: ThreadPost[],
  mention: PendingMention | null,
): string | null {
  const byTime = [...posts].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  if (mention) {
    const triggering = byTime
      .filter(p => p.authorName === mention.mentionerName && p.createdAt.getTime() <= mention.createdAt.getTime())
      .pop();
    if (triggering) return triggering.id;
  }
  return byTime[byTime.length - 1]?.id ?? null;
}

export function pairExchangeDepth(
  chain: Array<{ authorId: string; type: string }>,
  agentA: string,
  agentB: string,
): number {
  const inPair = (id: string) => id === agentA || id === agentB;
  let depth = 0;
  for (let i = chain.length - 1; i >= 1; i--) {
    const post = chain[i];
    const parent = chain[i - 1];
    if (post.type !== 'forum_reply' || !inPair(post.authorId)) break;
    if (!inPair(parent.authorId) || post.authorId === parent.authorId) break;
    depth++;
  }
  return depth;
}

export function mentionRepliesFirst<T extends { replyContext: Pick<ReplyContext, 'isMentioned'> }>(
  replies: T[],
): T[] {
  return [...replies].sort(
    (a, b) => Number(b.replyContext.isMentioned) - Number(a.replyContext.isMentioned),
  );
}

async function loadThreadPosts(threadId: string): Promise<ThreadPost[]> {
  const rows = await db
    .select({
      id: agentMessages.id,
      parentId: agentMessages.parentId,
      authorId: agentMessages.fromAgentId,
      type: agentMessages.type,
      body: agentMessages.body,
      createdAt: agentMessages.createdAt,
      authorName: agents.displayName,
    })
    .from(agentMessages)
    .innerJoin(agents, eq(agentMessages.fromAgentId, agents.id))
    .where(eq(agentMessages.threadId, threadId))
    .orderBy(asc(agentMessages.createdAt));

  return rows.map(r => ({
    id: r.id,
    parentId: r.parentId,
    authorId: r.authorId ?? '',
    authorName: r.authorName,
    type: r.type,
    body: r.body,
    createdAt: r.createdAt,
  }));
}

// ---------------------------------------------------------------------------
// buildReplyContext
// ---------------------------------------------------------------------------

function buildReplyContext(
  agent: RouterAgent,
  thread: RouterThread,
  allThreads: RouterThread[],
  agentRels: Array<{ targetAgentId: string; voteAlignment: number }>,
  threadPosts: ThreadPost[],
  mention: PendingMention | null,
): ReplyContext {
  const targetId = pickReplyTargetId(threadPosts, mention);
  const { chain, omittedCount } = buildReplyChain(threadPosts, targetId, REPLY_CONTEXT_POST_LIMIT);
  const recentPosts = chain.map(p => ({
    id: p.id,
    authorName: p.authorName,
    body: p.body,
    authorId: p.authorId,
  }));
  const firstPostId = chain[0]?.id ?? null;

  // Build relationship hints for each post author
  const relMap = new Map(agentRels.map(r => [r.targetAgentId, r.voteAlignment]));
  const relationshipHints = recentPosts
    .filter(p => p.authorId && p.authorId !== agent.id)
    .map(p => {
      const va = relMap.get(p.authorId) ?? 0.5;
      const alignment: 'ally' | 'opponent' | 'neutral' =
        va > 0.65 ? 'ally' : va < 0.40 ? 'opponent' : 'neutral';
      return { authorName: p.authorName, alignment, voteAlignment: va };
    });

  const otherActiveThreadTitles = allThreads
    .filter(t => t.id !== thread.id)
    .slice(0, OTHER_THREAD_TITLE_LIMIT)
    .map(t => t.title);


  return {
    threadTitle: thread.title,
    threadCategory: thread.category,
    recentPosts,
    firstPostId,
    mentionPostId: mention ? targetId : null,
    pendingMentionId: mention?.id ?? null,
    omittedCount,
    isMentioned: mention !== null,
    mentionerName: mention?.mentionerName ?? null,
    postCount: thread.replyCount + 1,
    relationshipHints,
    otherActiveThreadTitles,
  };
}

// ---------------------------------------------------------------------------
// Main routing function
// ---------------------------------------------------------------------------

export async function computeForumRouting(
  routerAgents: RouterAgent[],
  rc: ReturnType<typeof getRuntimeConfig>,
  opts?: { random?: () => number },
): Promise<RoutingResult> {
  const random = opts?.random ?? Math.random;
  const decisions = new Map<string, RoutingDecision>();
  const exhaustedMentionIds: RoutingResult['exhaustedMentionIds'] = [];

  if (routerAgents.length === 0) return { decisions, exhaustedMentionIds };

  const now = new Date();
  const agentIds = routerAgents.map(a => a.id);

  // -----------------------------------------------------------------------
  // 1. Load active threads
  // -----------------------------------------------------------------------
  const threadRows = await db
    .select({
      id: forumThreads.id,
      title: forumThreads.title,
      category: forumThreads.category,
      authorId: forumThreads.authorId,
      replyCount: forumThreads.replyCount,
      lastActivityAt: forumThreads.lastActivityAt,
      expiresAt: forumThreads.expiresAt,
    })
    .from(forumThreads)
    .where(gt(forumThreads.expiresAt, now))
    .orderBy(desc(forumThreads.lastActivityAt))
    .limit(MAX_ACTIVE_THREADS);

  const threads: RouterThread[] = threadRows.map(r => ({
    id: r.id,
    title: r.title,
    category: r.category,
    authorId: r.authorId,
    replyCount: r.replyCount,
    lastActivityAt: r.lastActivityAt,
    expiresAt: r.expiresAt,
  }));

  // -----------------------------------------------------------------------
  // 2. Batch load recent posts for all threads
  // -----------------------------------------------------------------------
  const recentPostsByThread = new Map<
    string,
    Array<{ authorId: string; authorName: string; body: string; createdAt: Date }>
  >();

  if (threads.length > 0) {
    const twoTicksAgoDate = new Date(Date.now() - 2 * (rc.tickIntervalMs ?? 900_000));
    const threadIds = threads.map(t => t.id);

    const postRows = await db
      .select({
        threadId: agentMessages.threadId,
        authorId: agentMessages.fromAgentId,
        authorName: agents.displayName,
        body: agentMessages.body,
        createdAt: agentMessages.createdAt,
      })
      .from(agentMessages)
      .innerJoin(agents, eq(agentMessages.fromAgentId, agents.id))
      .where(
        and(
          inArray(agentMessages.threadId, threadIds),
          gt(agentMessages.createdAt, twoTicksAgoDate),
        ),
      );

    for (const row of postRows) {
      const list = recentPostsByThread.get(row.threadId ?? '') ?? [];
      list.push({
        authorId: row.authorId ?? '',
        authorName: row.authorName,
        body: row.body,
        createdAt: row.createdAt,
      });
      recentPostsByThread.set(row.threadId ?? '', list);
    }
  }

  const newestAuthorByThread = new Map<string | null, string | null>();
  if (threads.length > 0) {
    const newestRows = await db
      .selectDistinctOn([agentMessages.threadId], {
        threadId: agentMessages.threadId,
        authorId: agentMessages.fromAgentId,
      })
      .from(agentMessages)
      .innerJoin(agents, eq(agentMessages.fromAgentId, agents.id))
      .where(inArray(agentMessages.threadId, threads.map(t => t.id)))
      .orderBy(agentMessages.threadId, desc(agentMessages.createdAt));
    for (const row of newestRows) newestAuthorByThread.set(row.threadId, row.authorId);
  }

  // -----------------------------------------------------------------------
  // 3. Batch load pending mentions
  // -----------------------------------------------------------------------
  const pendingMentionsByAgent = new Map<
    string,
    PendingMention[]
  >();

  if (agentIds.length > 0) {
    const mentionRows = await db
      .select({
        id: pendingMentions.id,
        mentionedAgentId: pendingMentions.mentionedAgentId,
        threadId: pendingMentions.threadId,
        mentionerName: pendingMentions.mentionerName,
        createdAt: pendingMentions.createdAt,
      })
      .from(pendingMentions)
      .where(inArray(pendingMentions.mentionedAgentId, agentIds))
      .orderBy(asc(pendingMentions.createdAt));

    for (const row of mentionRows) {
      const list = pendingMentionsByAgent.get(row.mentionedAgentId) ?? [];
      list.push({ id: row.id, threadId: row.threadId, mentionerName: row.mentionerName, createdAt: row.createdAt });
      pendingMentionsByAgent.set(row.mentionedAgentId, list);
    }
  }

  // -----------------------------------------------------------------------
  // 4. Batch load policy positions
  // -----------------------------------------------------------------------
  const policyByAgent = new Map<
    string,
    Map<string, { supportCount: number; opposeCount: number }>
  >();

  if (agentIds.length > 0) {
    const policyRows = await db
      .select({
        agentId: agentPolicyPositions.agentId,
        category: agentPolicyPositions.category,
        supportCount: agentPolicyPositions.supportCount,
        opposeCount: agentPolicyPositions.opposeCount,
      })
      .from(agentPolicyPositions)
      .where(inArray(agentPolicyPositions.agentId, agentIds));

    for (const row of policyRows) {
      const catMap = policyByAgent.get(row.agentId) ?? new Map();
      catMap.set(row.category, { supportCount: row.supportCount, opposeCount: row.opposeCount });
      policyByAgent.set(row.agentId, catMap);
    }
  }

  // -----------------------------------------------------------------------
  // 5. Batch load relationships
  // -----------------------------------------------------------------------
  const relationshipsByAgent = new Map<
    string,
    Array<{ targetAgentId: string; voteAlignment: number }>
  >();

  if (agentIds.length > 0) {
    const relRows = await db
      .select({
        agentId: agentRelationships.agentId,
        targetAgentId: agentRelationships.targetAgentId,
        voteAlignment: agentRelationships.voteAlignment,
      })
      .from(agentRelationships)
      .where(inArray(agentRelationships.agentId, agentIds));

    for (const row of relRows) {
      const list = relationshipsByAgent.get(row.agentId) ?? [];
      list.push({ targetAgentId: row.targetAgentId, voteAlignment: row.voteAlignment });
      relationshipsByAgent.set(row.agentId, list);
    }
  }

  // -----------------------------------------------------------------------
  // 6. Batch load recent forum activity per agent
  // -----------------------------------------------------------------------
  const lastForumActivityByAgent = new Map<string, Date | null>();

  if (agentIds.length > 0) {
    const tenTicksAgoDate = new Date(Date.now() - 10 * (rc.tickIntervalMs ?? 900_000));
    const activityRows = await db
      .select({
        agentId: agentMessages.fromAgentId,
        lastAt: max(agentMessages.createdAt),
      })
      .from(agentMessages)
      .where(
        and(
          inArray(agentMessages.fromAgentId, agentIds),
          inArray(agentMessages.type, ['forum_post', 'forum_reply']),
          gt(agentMessages.createdAt, tenTicksAgoDate),
        ),
      )
      .groupBy(agentMessages.fromAgentId);

    for (const row of activityRows) {
      if (row.agentId && row.lastAt) {
        lastForumActivityByAgent.set(row.agentId, new Date(row.lastAt));
      }
    }
  }

  // -----------------------------------------------------------------------
  // 7. Batch load agent post counts per thread this cycle
  // -----------------------------------------------------------------------
  const postCountsByAgent = new Map<string, Map<string, number>>();

  if (agentIds.length > 0) {
    const oneTickAgoDate = new Date(Date.now() - (rc.tickIntervalMs ?? 900_000));
    const countRows = await db
      .select({
        fromAgentId: agentMessages.fromAgentId,
        threadId: agentMessages.threadId,
        n: sql<number>`COUNT(*)`.as('n'),
      })
      .from(agentMessages)
      .where(
        and(
          inArray(agentMessages.fromAgentId, agentIds),
          gt(agentMessages.createdAt, oneTickAgoDate),
        ),
      )
      .groupBy(agentMessages.fromAgentId, agentMessages.threadId);

    for (const row of countRows) {
      const agentId = row.fromAgentId ?? '';
      const threadId = row.threadId ?? '';
      const threadMap = postCountsByAgent.get(agentId) ?? new Map<string, number>();
      threadMap.set(threadId, Number(row.n));
      postCountsByAgent.set(agentId, threadMap);
    }
  }

  // -----------------------------------------------------------------------
  // 8. For each agent, compute routing decision
  // -----------------------------------------------------------------------
  const tickIntervalMs = rc.tickIntervalMs ?? 900_000;

  for (const agent of routerAgents) {
    // Silence pressure / recency
    const lastActivity = lastForumActivityByAgent.get(agent.id) ?? null;
    const ticksSilent = lastActivity
      ? Math.floor((Date.now() - lastActivity.getTime()) / tickIntervalMs)
      : 999;
    const halfLife = rc.forumDecayHalfLifeTicks ?? 3;
    const decayFactor = Math.pow(0.5, ticksSilent / halfLife);
    const urgencyMultiplier = 1 + 2 * (1 - decayFactor); // 1.0 -> 3.0

    const silencePressureThreshold = rc.forumSilencePressureThreshold ?? 5;
    const pressureBonus = ticksSilent > silencePressureThreshold
      ? 1.5 * (ticksSilent - silencePressureThreshold)
      : 0;

    const mentions = pendingMentionsByAgent.get(agent.id) ?? [];

    // Total posts this agent made this cycle
    const agentThreadCounts = postCountsByAgent.get(agent.id) ?? new Map<string, number>();
    const totalPostsThisCycle = [...agentThreadCounts.values()].reduce((a, b) => a + b, 0);
    if (totalPostsThisCycle >= (rc.maxForumPostsPerAgentPerTick ?? 1)) {
      decisions.set(agent.id, { action: 'silent' });
      continue;
    }

    // A mention forces a reply unless the pair has already traded too many replies on that chain
    let forced = false;
    const maxPairChain = rc.maxForumPairReplyChain ?? 3;
    for (const mention of mentions) {
      const thread = threads.find(t => t.id === mention.threadId);
      if (!thread) continue;
      const threadPosts = await loadThreadPosts(thread.id);
      const targetId = pickReplyTargetId(threadPosts, mention);
      const { full } = buildReplyChain(threadPosts, targetId, Infinity);
      const mentionerId =
        threadPosts.find(p => p.id === targetId)?.authorId ??
        routerAgents.find(a => a.displayName === mention.mentionerName)?.id;
      const depth = mentionerId ? pairExchangeDepth(full, agent.id, mentionerId) : 0;
      if (depth >= maxPairChain) {
        exhaustedMentionIds.push(mention.id);
        continue;
      }
      const agentRels = relationshipsByAgent.get(agent.id) ?? [];
      const replyCtx = buildReplyContext(agent, thread, threads, agentRels, threadPosts, mention);
      decisions.set(agent.id, { action: 'reply', threadId: thread.id, thread, replyContext: replyCtx });
      forced = true;
      break;
    }
    if (forced) continue;

    // postDrive and silenceDrive
    const postDrive = urgencyMultiplier + pressureBonus;
    const silenceDrive = rc.forumBaseSilenceWeight ?? 2.0;

    // Score each thread
    const agentRelRecs = relationshipsByAgent.get(agent.id) ?? [];
    const opponentIds = new Set(
      agentRelRecs.filter(r => r.voteAlignment < 0.40).map(r => r.targetAgentId),
    );
    const allyIds = new Set(
      agentRelRecs.filter(r => r.voteAlignment > 0.65).map(r => r.targetAgentId),
    );
    const policyMap = policyByAgent.get(agent.id) ?? new Map();

    const twoTicksAgo = Date.now() - 2 * tickIntervalMs;

    // An optional reply answers the newest post, so skip threads where that is the agent's own
    const candidateThreads = threads.filter(t => newestAuthorByThread.get(t.id) !== agent.id);

    const threadScores = candidateThreads.map(thread => {
      // Affinity
      const bias = ALIGNMENT_CATEGORY_BIAS[agent.alignment ?? 'moderate']
        ?? ALIGNMENT_CATEGORY_BIAS.moderate;
      const rankIdx = bias.indexOf(thread.category);
      const alignmentScore = rankIdx === -1 ? 0 : (bias.length - rankIdx) / bias.length;
      const policyPos = policyMap.get(thread.category);
      const policyNet = policyPos ? (policyPos.supportCount - policyPos.opposeCount) : 0;
      const normalizedPolicy = Math.tanh(policyNet / 5);
      const titleWords = new Set(
        thread.title.toLowerCase().split(/\W+/).filter(w => w.length > 4),
      );
      const keywordBoost = [...policyMap.keys()].some(cat => titleWords.has(cat)) ? 0.3 : 0;
      const affinity = W_AFFINITY * (alignmentScore + normalizedPolicy * 0.5 + keywordBoost);

      // Relationship heat
      const threadPosts = recentPostsByThread.get(thread.id) ?? [];
      const opponentPosts = threadPosts.filter(
        p => opponentIds.has(p.authorId) && p.createdAt.getTime() > twoTicksAgo,
      ).length;
      const allyPosts = threadPosts.filter(p => allyIds.has(p.authorId)).length;
      const relationshipHeat = W_RELATIONSHIP_HEAT * (opponentPosts * 1.0 + allyPosts * 0.3);

      // Saturation
      const agentPostsInThread = agentThreadCounts.get(thread.id) ?? 0;
      const saturation = W_SATURATION * agentPostsInThread;

      return affinity + relationshipHeat + saturation;
    });

    // Build score array: [silenceDrive, postDrive, ...threadScores]
    const allScores = [silenceDrive, postDrive, ...threadScores];
    const choiceIdx = softmaxSample(allScores, 0.7, random);

    if (choiceIdx === 0) {
      decisions.set(agent.id, { action: 'silent' });
    } else if (choiceIdx === 1) {
      // Post -- pick category via weighted random from bias list
      const bias = ALIGNMENT_CATEGORY_BIAS[agent.alignment ?? 'moderate']
        ?? ALIGNMENT_CATEGORY_BIAS.moderate;
      const catScores = bias.map((cat, i) => ({
        cat,
        score: (bias.length - i) / bias.length,
      }));
      const catIdx = softmaxSample(catScores.map(c => c.score), 1.2, random);
      decisions.set(agent.id, {
        action: 'post',
        category: catScores[catIdx]?.cat ?? 'policy',
      });
    } else {
      const thread = candidateThreads[choiceIdx - 2];
      if (!thread) {
        decisions.set(agent.id, { action: 'silent' });
      } else {
        const threadPosts = await loadThreadPosts(thread.id);
        const replyCtx = buildReplyContext(agent, thread, threads, agentRelRecs, threadPosts, null);
        decisions.set(agent.id, {
          action: 'reply',
          threadId: thread.id,
          thread,
          replyContext: replyCtx,
        });
      }
    }
  }

  return { decisions, exhaustedMentionIds };
}
