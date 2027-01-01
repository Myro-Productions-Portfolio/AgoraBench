import type { AgentDecision } from '../services/ai.js';

const ESCAPES: Record<string, string> = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f' };

// JSON.parse would reject the raw newlines and stray escapes common in malformed output.
const unescapeJson = (s: string): string =>
  s.replace(/\\(?:u([0-9a-fA-F]{4})|([\s\S]))/g, (_m, hex: string | undefined, c: string) =>
    hex ? String.fromCharCode(parseInt(hex, 16)) : ESCAPES[c] ?? c);

export function tryPartialRecovery(raw: string): AgentDecision | null {
  const actionMatch = raw.match(/"action"\s*:\s*"([^"]+)"/);
  if (!actionMatch) return null;
  const reasoningMatch = raw.match(/"reasoning"\s*:\s*"((?:[^"\\]|\\[\s\S])*)"([\s\S]*)/);
  // A quote not followed by JSON structure is an unescaped quote inside the text.
  const truncated = reasoningMatch !== null
    && !/^\s*(?:$|[}\]]|,\s*(?:$|["}]|data\b))/.test(reasoningMatch[2]);
  const choiceMatch = raw.match(/"choice"\s*:\s*"([^"]+)"/);
  return {
    action: actionMatch[1],
    reasoning: reasoningMatch ? unescapeJson(reasoningMatch[1]) : 'partial recovery',
    // Callers that publish reasoning as user-visible text must check these flags, not the string.
    ...(reasoningMatch ? {} : { reasoningIsPlaceholder: true }),
    ...(truncated ? { reasoningIsTruncated: true } : {}),
    ...(choiceMatch ? { data: { choice: choiceMatch[1] } } : {}),
  };
}
