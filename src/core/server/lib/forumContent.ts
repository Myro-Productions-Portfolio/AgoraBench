import type { AgentDecision } from '../services/ai.js';

export type ForumSkipReason = 'placeholder_body' | 'truncated_body' | 'missing_title' | 'short_body';

type BodyReason = Exclude<ForumSkipReason, 'missing_title'>;

function bodyReason(d: AgentDecision): BodyReason | null {
  if (d.reasoningIsPlaceholder) return 'placeholder_body';
  if (d.reasoningIsTruncated) return 'truncated_body';
  if (typeof d.reasoning !== 'string' || d.reasoning.trim().length < 10) return 'short_body';
  return null;
}

export function forumPostContent(
  d: AgentDecision,
): { ok: true; title: string; body: string } | { ok: false; reason: ForumSkipReason } {
  const reason = bodyReason(d);
  if (reason) return { ok: false, reason };
  const title = d.data?.['title'];
  if (typeof title !== 'string' || !title.trim()) return { ok: false, reason: 'missing_title' };
  return { ok: true, title: title.trim(), body: d.reasoning };
}

export function forumReplyBody(
  d: AgentDecision,
): { ok: true; body: string } | { ok: false; reason: BodyReason } {
  const reason = bodyReason(d);
  if (reason) return { ok: false, reason };
  return { ok: true, body: d.reasoning };
}
