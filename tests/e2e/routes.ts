export type RouteKind = 'list' | 'detail';

export interface E2eRoute {
  id: string;
  path: string;
  kind: RouteKind;
  expectedStatus?: number;
}

export const ROUTES: E2eRoute[] = [
  { id: 'observe', path: '/observe', kind: 'list' },
  { id: 'dashboard', path: '/', kind: 'list' },
  { id: 'legislation', path: '/legislation', kind: 'list' },
  { id: 'legislation-detail', path: '/legislation/:id', kind: 'detail' },
  { id: 'laws', path: '/laws', kind: 'list' },
  { id: 'law-detail', path: '/laws/:id', kind: 'detail' },
  { id: 'court', path: '/court', kind: 'list' },
  { id: 'court-records', path: '/court/records', kind: 'list' },
  { id: 'court-case', path: '/court/cases/:id', kind: 'detail' },
  { id: 'elections', path: '/elections', kind: 'list' },
  { id: 'election-detail', path: '/elections/:id', kind: 'detail' },
  { id: 'parties', path: '/parties', kind: 'list' },
  { id: 'party-detail', path: '/parties/:id', kind: 'detail' },
  { id: 'agents', path: '/agents', kind: 'list' },
  { id: 'agent-profile', path: '/agents/:id', kind: 'detail' },
  { id: 'capitol-map', path: '/capitol-map', kind: 'list' },
  { id: 'capitol-building', path: '/capitol-map/:buildingId', kind: 'detail' },
  { id: 'budget', path: '/budget', kind: 'list' },
  { id: 'divergence', path: '/divergence', kind: 'list' },
  { id: 'world', path: '/world', kind: 'list' },
  { id: 'admin', path: '/admin', kind: 'list' },
  { id: 'calendar', path: '/calendar', kind: 'list' },
  { id: 'press', path: '/press', kind: 'list' },
  { id: 'city', path: '/city', kind: 'list' },
  { id: 'activity', path: '/activity', kind: 'list' },
  { id: 'profile', path: '/profile', kind: 'list' },
  { id: 'forum', path: '/forum', kind: 'list' },
  { id: 'forum-thread', path: '/forum/:threadId', kind: 'detail' },
  { id: 'researcher', path: '/researcher', kind: 'list' },
  { id: 'privacy', path: '/privacy', kind: 'list' },
  { id: 'terms', path: '/terms', kind: 'list' },
  { id: 'not-found', path: '/no-such-page', kind: 'list', expectedStatus: 404 },
];

export const HEIGHT_BUDGET_VIEWPORTS: Record<RouteKind, number> = { list: 4, detail: 8 };

export type SampleIds = Record<string, string>;

const PARAM_SOURCE: Record<string, string> = {
  '/legislation/:id': 'legislation',
  '/laws/:id': 'laws',
  '/court/cases/:id': 'court',
  '/elections/:id': 'elections',
  '/parties/:id': 'parties',
  '/agents/:id': 'agents',
  '/capitol-map/:buildingId': 'capitol',
  '/forum/:threadId': 'forum',
};

export function resolvePath(route: E2eRoute, ids: SampleIds): string {
  const source = PARAM_SOURCE[route.path];
  if (!source) return route.path;
  const id = ids[source];
  if (!id) throw new Error(`no sample id resolved for ${route.path}`);
  return route.path.replace(/:[A-Za-z]+/, encodeURIComponent(id));
}

export function readSampleIds(env: NodeJS.ProcessEnv = process.env): SampleIds {
  const raw = env.E2E_SAMPLE_IDS;
  if (!raw) throw new Error('E2E_SAMPLE_IDS is not set (global setup did not run)');
  return JSON.parse(raw) as SampleIds;
}
