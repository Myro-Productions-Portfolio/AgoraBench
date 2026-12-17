export interface KnownFailure {
  route: string;
  check: string;
  projects?: Array<'desktop' | 'mobile'>;
  reason: string;
  flaky?: boolean;
}

export const KNOWN_FAILURES: KnownFailure[] = [
  { route: 'activity', check: 'height-budget', reason: 'page taller than the viewport budget (runaway height)' },
  { route: 'admin', check: 'console-errors', reason: 'signed-out visitor gets 401 from an owner-only API call' },
  { route: 'admin', check: 'failed-requests', reason: 'signed-out visitor gets 401 from an owner-only API call' },
  { route: 'calendar', check: 'height-budget', reason: 'page taller than the viewport budget (runaway height)' },
  { route: 'dashboard', check: 'height-stable', flaky: true, reason: 'page height keeps changing with live data' },
  { route: 'divergence', check: 'height-budget', reason: 'page taller than the viewport budget (runaway height)' },
  { route: 'elections', check: 'height-budget', reason: 'page taller than the viewport budget (runaway height)' },
  { route: 'forum', check: 'height-budget', reason: 'page taller than the viewport budget (runaway height)' },
  { route: 'laws', check: 'height-budget', reason: 'page taller than the viewport budget (runaway height)' },
  { route: 'legislation', check: 'height-budget', reason: 'page taller than the viewport budget (runaway height)' },
  { route: 'profile', check: 'console-errors', reason: 'signed-out visitor gets 401 from an owner-only API call' },
  { route: 'profile', check: 'failed-requests', reason: 'signed-out visitor gets 401 from an owner-only API call' },
  { route: 'researcher', check: 'console-errors', reason: 'signed-out visitor gets 401 from an owner-only API call' },
  { route: 'researcher', check: 'failed-requests', reason: 'signed-out visitor gets 401 from an owner-only API call' },
  { route: 'http-404-api', check: 'content-type', reason: 'soft 404: unknown /api paths return the HTML shell' },
  { route: 'http-404-api', check: 'status', reason: 'soft 404: unknown /api paths return 200' },
  { route: 'http-404-page', check: 'status', reason: 'soft 404: unknown paths return 200' },
  { route: 'activity', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'agent-profile', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'agent-profile', check: 'console-errors', projects: ['mobile'], flaky: true, reason: 'intermittent Clerk script load failure' },
  { route: 'agents', check: 'height-budget', projects: ['mobile'], reason: 'page taller than the viewport budget (runaway height)' },
  { route: 'agents', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'budget', check: 'height-budget', projects: ['mobile'], reason: 'page taller than the viewport budget (runaway height)' },
  { route: 'budget', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'calendar', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'capitol-building', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'capitol-map', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'city', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'court', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'court-case', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'court-records', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'dashboard', check: 'height-budget', projects: ['mobile'], reason: 'page taller than the viewport budget (runaway height)' },
  { route: 'dashboard', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'divergence', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'divergence', check: 'scroll-top', projects: ['mobile'], flaky: true, reason: 'page scrolls itself away from the top on load' },
  { route: 'election-detail', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'elections', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'elections', check: 'scroll-top', projects: ['mobile'], flaky: true, reason: 'page scrolls itself away from the top on load' },
  { route: 'forum', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'forum-thread', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'law-detail', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'laws', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'legislation', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'legislation-detail', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'not-found', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'parties', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'parties', check: 'scroll-top', projects: ['mobile'], flaky: true, reason: 'page scrolls itself away from the top on load' },
  { route: 'party-detail', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'press', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'privacy', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'profile', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'researcher', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'terms', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'world', check: 'overflow', projects: ['mobile'], reason: 'mobile horizontal overflow: content wider than the 390px viewport' },
  { route: 'elections', check: 'height-stable', flaky: true, reason: 'page height keeps changing with live data' },
  { route: 'budget', check: 'scroll-top', projects: ['mobile'], flaky: true, reason: 'page scrolls itself away from the top on load' },
  { route: 'activity', check: 'scroll-top', projects: ['mobile'], flaky: true, reason: 'page scrolls itself away from the top on load' },
];

export function knownFailuresFor(route: string, project: string): Map<string, KnownFailure> {
  const map = new Map<string, KnownFailure>();
  for (const k of KNOWN_FAILURES) {
    if (k.route !== route) continue;
    if (k.projects && !k.projects.includes(project as 'desktop' | 'mobile')) continue;
    map.set(k.check, k);
  }
  return map;
}
