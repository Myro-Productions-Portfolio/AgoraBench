import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROUTES, matchRoute } from '@shared/routes';

describe('matchRoute', () => {
  it('matches static and param routes', () => {
    expect(matchRoute('/laws')?.id).toBe('laws');
    expect(matchRoute('/laws/abc')?.id).toBe('law-detail');
    expect(matchRoute('/')?.id).toBe('dashboard');
  });

  it('tolerates a trailing slash', () => {
    expect(matchRoute('/laws/')?.id).toBe('laws');
  });

  it('returns null for unknown, over-deep and asset paths', () => {
    expect(matchRoute('/no-such-page')).toBeNull();
    expect(matchRoute('/laws/a/b')).toBeNull();
    expect(matchRoute('/assets/x.js')).toBeNull();
  });

  it('ignores case like the client router', () => {
    expect(matchRoute('/Laws')?.id).toBe('laws');
    expect(matchRoute('/COURT/Records')?.id).toBe('court-records');
    expect(matchRoute('/Laws/AbC')?.id).toBe('law-detail');
  });

  it('prefers a static segment over a param', () => {
    expect(matchRoute('/court/records')?.id).toBe('court-records');
    expect(matchRoute('/court/cases/7')?.id).toBe('court-case');
  });
});

describe('ROUTES', () => {
  it('has unique ids and paths', () => {
    expect(new Set(ROUTES.map((r) => r.id)).size).toBe(ROUTES.length);
    expect(new Set(ROUTES.map((r) => r.path)).size).toBe(ROUTES.length);
  });

  it('covers every <Route path> in App.tsx (drift guard)', () => {
    const src = readFileSync(resolve(__dirname, '../../../src/core/client/App.tsx'), 'utf8');
    const paths = [...src.matchAll(/path="([^"]+)"/g)].map((m) => m[1]).filter((p) => p !== '*');
    expect(paths.length).toBeGreaterThan(20);
    for (const p of paths) {
      expect(ROUTES.find((r) => r.path === p), `missing manifest entry for ${p}`).toBeDefined();
    }
  });

  it('lists the rail in design order', () => {
    const rail = ROUTES.filter((r) => r.navGroup).map((r) => `${r.navGroup}:${r.navLabel}`);
    expect(rail).toEqual([
      'watch:Dashboard',
      'watch:Capitol map',
      'watch:Activity',
      'government:Legislation',
      'government:Laws',
      'government:Court',
      'government:Elections',
      'government:Calendar',
      'people:Agents',
      'people:Economy',
      'talk:Press',
      'talk:Forum',
      'you:Profile',
      'you:Admin',
    ]);
  });

  it('marks laws as a built new page', () => {
    expect(ROUTES.find((r) => r.id === 'laws')?.newPage).toBe(true);
  });
});
