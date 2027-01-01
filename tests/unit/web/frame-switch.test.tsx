import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { matchRoute } from '@shared/routes';
import { resetUiFlagsForTests } from '@/lib/ui-flags';

const mounts = vi.hoisted(() => ({ layout: 0 }));

vi.mock('../../../src/core/client/components/Layout', async () => {
  const React = await import('react');
  const { Outlet: RouterOutlet } = await import('react-router-dom');
  return {
    Layout: () => {
      React.useEffect(() => {
        mounts.layout += 1;
      }, []);
      return React.createElement('div', { 'data-testid': 'layout' }, React.createElement(RouterOutlet));
    },
  };
});

vi.mock('@/components/frame/AppFrame', () => ({
  AppFrame: () => {
    throw new Error('AppFrame boom');
  },
}));

import { FrameSwitch, FlagPage } from '../../../src/core/client/components/FlagRoute';

let nav: ReturnType<typeof useNavigate>;
function Nav() {
  nav = useNavigate();
  return null;
}

function Tree({ at }: { at: string }) {
  return (
    <MemoryRouter initialEntries={[at]}>
      <Nav />
      <Routes>
        <Route element={<FrameSwitch />}>
          <Route path="/" element={<p>dashboard</p>} />
          <Route path="/laws" element={<FlagPage id="laws" old={<p>old laws</p>} next={<p>new laws</p>} />} />
          <Route path="/laws/:id" element={<p>law detail</p>} />
          <Route path="*" element={<FlagPage id="not-found" old={<p>old 404</p>} next={<p>new 404</p>} />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  mounts.layout = 0;
  localStorage.clear();
  resetUiFlagsForTests();
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('FrameSwitch', () => {
  it('renders an unflagged route at once while flags are pending', () => {
    render(<Tree at="/" />);
    expect(screen.getByText('dashboard')).toBeInTheDocument();
    expect(screen.getByTestId('layout')).toBeInTheDocument();
  });

  it('keeps Layout mounted across / -> /laws -> / in old mode', async () => {
    vi.useFakeTimers();
    try {
      render(<Tree at="/" />);
      await act(async () => {
        nav('/laws');
      });
      expect(screen.queryByTestId('layout')).toBeNull(); // pending: flagged route waits
      await act(async () => {
        vi.advanceTimersByTime(1500);
      });
      expect(screen.getByText('old laws')).toBeInTheDocument();
      await act(async () => {
        nav('/');
      });
      expect(screen.getByText('dashboard')).toBeInTheDocument();
      expect(mounts.layout).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps Layout mounted when flags are already settled', async () => {
    vi.useFakeTimers();
    try {
      render(<Tree at="/" />);
      await act(async () => {
        vi.advanceTimersByTime(1500);
      });
      await act(async () => {
        nav('/laws');
      });
      await act(async () => {
        nav('/nowhere');
      });
      await act(async () => {
        nav('/');
      });
      expect(mounts.layout).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('renders /laws/:id inside Layout', () => {
    render(<Tree at="/laws/abc" />);
    expect(screen.getByTestId('layout')).toContainElement(screen.getByText('law detail'));
  });
});

describe('FrameSwitch when the new frame fails', () => {
  it.each([
    ['/laws', 'old laws', 'new laws'],
    ['/nowhere', 'old 404', 'new 404'],
  ])('renders the legacy page inside the legacy layout at %s', async (at, oldText, newText) => {
    localStorage.setItem('agora.ui', 'preview');
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(<Tree at={at} />);
      expect(await screen.findByTestId('layout')).toHaveTextContent(oldText);
      expect(screen.queryByText(newText)).toBeNull();
    } finally {
      error.mockRestore();
    }
  });
});

describe('App route manifest', () => {
  it('every concrete path in App.tsx is in ROUTES', () => {
    const src = readFileSync(path.resolve(__dirname, '../../../src/core/client/App.tsx'), 'utf8');
    const paths = [...src.matchAll(/path="(\/[^"]*)"/g)].map((m) => m[1]);
    expect(paths.length).toBeGreaterThan(20);
    const missing = paths.filter((p) => matchRoute(p.replace(/:[A-Za-z]+/g, 'x')) === null);
    expect(missing).toEqual([]);
  });
});
