export type NavGroup = 'watch' | 'government' | 'people' | 'talk' | 'you';

export interface RouteDef {
  id: string;
  path: string;
  title: string;
  navGroup?: NavGroup;
  navLabel?: string;
  newPage?: boolean;
}

export type FlaggableRouteId = 'laws' | 'not-found';

export const ROUTES: readonly RouteDef[] = [
  { id: 'dashboard', path: '/', title: 'Dashboard', navGroup: 'watch', navLabel: 'Dashboard' },
  { id: 'capitol-map', path: '/capitol-map', title: 'Capitol map', navGroup: 'watch', navLabel: 'Capitol map' },
  { id: 'activity', path: '/activity', title: 'Activity', navGroup: 'watch', navLabel: 'Activity' },
  { id: 'legislation', path: '/legislation', title: 'Legislation', navGroup: 'government', navLabel: 'Legislation' },
  { id: 'laws', path: '/laws', title: 'Laws', navGroup: 'government', navLabel: 'Laws', newPage: true },
  { id: 'court', path: '/court', title: 'Court', navGroup: 'government', navLabel: 'Court' },
  { id: 'elections', path: '/elections', title: 'Elections', navGroup: 'government', navLabel: 'Elections' },
  { id: 'calendar', path: '/calendar', title: 'Calendar', navGroup: 'government', navLabel: 'Calendar' },
  { id: 'agents', path: '/agents', title: 'Agents', navGroup: 'people', navLabel: 'Agents' },
  { id: 'budget', path: '/budget', title: 'Economy', navGroup: 'people', navLabel: 'Economy' },
  { id: 'press', path: '/press', title: 'Press', navGroup: 'talk', navLabel: 'Press' },
  { id: 'forum', path: '/forum', title: 'Forum', navGroup: 'talk', navLabel: 'Forum' },
  { id: 'profile', path: '/profile', title: 'Profile', navGroup: 'you', navLabel: 'Profile' },
  { id: 'admin', path: '/admin', title: 'Admin', navGroup: 'you', navLabel: 'Admin' },

  { id: 'bill-detail', path: '/legislation/:id', title: 'Bill' },
  { id: 'law-detail', path: '/laws/:id', title: 'Law' },
  { id: 'court-records', path: '/court/records', title: 'Court records' },
  { id: 'court-case', path: '/court/cases/:id', title: 'Court case' },
  { id: 'election-detail', path: '/elections/:id', title: 'Election' },
  { id: 'parties', path: '/parties', title: 'Parties' },
  { id: 'party-detail', path: '/parties/:id', title: 'Party' },
  { id: 'agent-profile', path: '/agents/:id', title: 'Agent' },
  { id: 'capitol-building', path: '/capitol-map/:buildingId', title: 'Capitol building' },
  { id: 'divergence', path: '/divergence', title: 'Divergence' },
  { id: 'world', path: '/world', title: 'World' },
  { id: 'city', path: '/city', title: 'City' },
  { id: 'forum-thread', path: '/forum/:threadId', title: 'Forum thread' },
  { id: 'researcher', path: '/researcher', title: 'Researcher' },
  { id: 'privacy', path: '/privacy', title: 'Privacy' },
  { id: 'terms', path: '/terms', title: 'Terms' },
  { id: 'observe', path: '/observe', title: 'Observer' },
  { id: 'design', path: '/_design', title: 'Design system' },
];

function segments(path: string): string[] {
  return path.split('/').filter((s) => s.length > 0);
}

export function matchRoute(pathname: string): RouteDef | null {
  const parts = segments(pathname);
  let best: RouteDef | null = null;
  let bestParams = Infinity;
  for (const route of ROUTES) {
    const pattern = segments(route.path);
    if (pattern.length !== parts.length) continue;
    let params = 0;
    const ok = pattern.every((seg, i) => {
      if (seg.startsWith(':')) {
        params++;
        return true;
      }
      return seg.toLowerCase() === parts[i]!.toLowerCase();
    });
    if (ok && params < bestParams) {
      best = route;
      bestParams = params;
    }
  }
  return best;
}
