import type { AgentDecision } from '../services/ai.js';

export function tryPartialRecovery(raw: string): AgentDecision | null {
  const actionMatch = raw.match(/"action"\s*:\s*"([^"]+)"/);
  if (!actionMatch) return null;
  const reasoningMatch = raw.match(/"reasoning"\s*:\s*"([^"]*)"/);
  const choiceMatch = raw.match(/"choice"\s*:\s*"([^"]+)"/);
  return {
    action: actionMatch[1],
    reasoning: reasoningMatch?.[1] ?? 'partial recovery',
    // Callers that publish reasoning as user-visible text must check this flag, not the string.
    ...(reasoningMatch ? {} : { reasoningIsPlaceholder: true }),
    ...(choiceMatch ? { data: { choice: choiceMatch[1] } } : {}),
  };
}
