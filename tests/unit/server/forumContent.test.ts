import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { tryPartialRecovery } from '@core/server/lib/decisionRecovery';
import { forumPostContent, forumReplyBody } from '@core/server/lib/forumContent';
import type { AgentDecision } from '@core/server/services/ai';

const post = (over: Partial<AgentDecision> = {}): AgentDecision => ({
  action: 'forum_post',
  reasoning: 'We should fund the levee repairs now.',
  data: { title: '  Levee funding  ' },
  ...over,
});

describe('tryPartialRecovery', () => {
  it('flags a placeholder when no reasoning can be salvaged', () => {
    const d = tryPartialRecovery('{"action": "forum_post", "data": {"title": "Water bill" ');
    expect(d?.reasoning).toBe('partial recovery');
    expect(d?.reasoningIsPlaceholder).toBe(true);
  });

  it('extracts reasoning and leaves the flag unset', () => {
    const d = tryPartialRecovery('{"action": "forum_post", "reasoning": "We should fund the levee repairs now.", "data": {');
    expect(d?.reasoning).toBe('We should fund the levee repairs now.');
    expect(d?.reasoningIsPlaceholder).not.toBe(true);
  });

  it('returns null without an action', () => {
    expect(tryPartialRecovery('garbage')).toBeNull();
  });
});

describe('placeholder regression chain', () => {
  it('never publishes a recovered placeholder as a post or reply', () => {
    const post_ = tryPartialRecovery('{"action": "forum_post", "data": {"title": "Water bill" ')!;
    expect(forumPostContent(post_)).toEqual({ ok: false, reason: 'placeholder_body' });
    const reply = tryPartialRecovery('{"action": "forum_reply", "data": {')!;
    expect(forumReplyBody(reply)).toEqual({ ok: false, reason: 'placeholder_body' });
  });
});

describe('forumPostContent', () => {
  it('accepts a valid decision and trims the title', () => {
    expect(forumPostContent(post())).toEqual({
      ok: true,
      title: 'Levee funding',
      body: 'We should fund the levee repairs now.',
    });
  });

  it('rejects a missing, blank, or non-string title', () => {
    expect(forumPostContent(post({ data: undefined }))).toEqual({ ok: false, reason: 'missing_title' });
    expect(forumPostContent(post({ data: { title: '   ' } }))).toEqual({ ok: false, reason: 'missing_title' });
    expect(forumPostContent(post({ data: { title: 42 } }))).toEqual({ ok: false, reason: 'missing_title' });
  });

  it('rejects a short body', () => {
    expect(forumPostContent(post({ reasoning: 'too short' }))).toEqual({ ok: false, reason: 'short_body' });
  });

  it('placeholder wins even with a title present', () => {
    expect(forumPostContent(post({ reasoningIsPlaceholder: true }))).toEqual({ ok: false, reason: 'placeholder_body' });
  });
});

describe('forumReplyBody', () => {
  it('accepts a valid reply', () => {
    expect(forumReplyBody(post({ action: 'forum_reply' }))).toEqual({ ok: true, body: 'We should fund the levee repairs now.' });
  });

  it('rejects a short reply', () => {
    expect(forumReplyBody(post({ reasoning: 'ok' }))).toEqual({ ok: false, reason: 'short_body' });
  });
});

describe('non-string or blank reasoning', () => {
  it.each([
    ['object', { text: 'We should fund the levee repairs now.' }],
    ['array', Array(12).fill('levee')],
    ['number', 12345678901],
    ['padded blank', ' '.repeat(20)],
    ['padded short', '   too short   '],
  ])('rejects %s for posts and replies', (_name, reasoning) => {
    const d = post({ reasoning: reasoning as unknown as string });
    expect(forumPostContent(d)).toEqual({ ok: false, reason: 'short_body' });
    expect(forumReplyBody(d)).toEqual({ ok: false, reason: 'short_body' });
  });
});

describe('agentTick source pin', () => {
  const src = readFileSync(path.resolve(__dirname, '../../../src/core/server/jobs/agentTick.ts'), 'utf8');
  it('uses the gates and has no filler-title fallback', () => {
    expect(src).not.toContain("'s thoughts on");
    expect(src).toContain('forumPostContent(decision)');
    expect(src).toContain('forumReplyBody(decision)');
  });
});
