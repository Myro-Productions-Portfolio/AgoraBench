import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const role = vi.hoisted(() => ({ value: null as string | null }));

vi.mock('@core/client/lib/useUserRole', () => ({ useUserRole: () => role.value }));
vi.mock('@core/client/lib/useLiveToasts', () => ({ useLiveToasts: () => {} }));
vi.mock('@core/client/lib/useGlobalShortcuts', () => ({ useGlobalShortcuts: () => {} }));
vi.mock('@core/client/components/GlobalSearch', () => ({ GlobalSearch: () => null }));
vi.mock('@core/client/components/WikiDrawer', () => ({ WikiDrawer: () => null }));
vi.mock('@core/client/components/ToastContainer', () => ({ ToastContainer: () => null }));
vi.mock('@/lib/ws-bridge', () => ({ useWsInvalidate: () => {} }));
vi.mock('@clerk/clerk-react', () => ({
  useUser: () => ({ isSignedIn: false, isLoaded: true }),
  SignInButton: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import { AppFrame } from '@/components/frame/AppFrame';
import { FooterBar, type Clock } from '@/components/frame/FooterBar';
import { LiveStrip } from '@/components/frame/LiveStrip';

function json(body: unknown) {
  return Promise.resolve({
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: () => Promise.resolve(body),
  } as Response);
}

function stubFetch(routes: Record<string, unknown>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const key = Object.keys(routes).find((k) => url.startsWith(`/api${k}`));
      return json(key ? { success: true, data: routes[key] } : { success: false, error: 'none' });
    }),
  );
}

function wrap(ui: React.ReactNode, at = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[at]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

function renderFrame(at: string) {
  return wrap(
    <Routes>
      <Route element={<AppFrame />}>
        <Route path="*" element={<p>page</p>} />
      </Route>
    </Routes>,
    at,
  );
}

function stubMatchMedia(reduced: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((q: string) => ({
      matches: reduced && q.includes('reduce'),
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    })),
  );
}

beforeEach(() => {
  localStorage.clear();
  role.value = null;
  stubMatchMedia(false);
  stubFetch({ '/clock': { tick: 4394, lastTickAt: null, intervalMs: 0, nextTickAt: null, state: 'live' }, '/activity': { events: [] } });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('menu rail', () => {
  it('marks Laws active on /laws and on a law detail page', () => {
    const { unmount } = renderFrame('/laws');
    const rail = screen.getAllByRole('navigation', { name: 'Main' })[0];
    expect(within(rail).getByRole('link', { name: 'Laws' })).toHaveAttribute('aria-current', 'page');
    expect(within(rail).getByRole('link', { name: 'Court' })).not.toHaveAttribute('aria-current');
    unmount();

    renderFrame('/laws/x');
    const rail2 = screen.getAllByRole('navigation', { name: 'Main' })[0];
    expect(within(rail2).getByRole('link', { name: 'Laws' })).toHaveAttribute('aria-current', 'true');
  });

  it('gives the body grid an explicit single column so wide content cannot widen the frame', () => {
    const { container } = renderFrame('/laws');
    const body = container.querySelector('main')!.parentElement!;
    expect(body.className).toContain('grid-cols-[minmax(0,1fr)]');
  });

  it('hides Admin unless the user is the owner', () => {
    const { unmount } = renderFrame('/laws');
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
    unmount();

    role.value = 'owner';
    renderFrame('/laws');
    expect(screen.getByRole('link', { name: 'Admin' })).toBeInTheDocument();
  });

  it('opens a titled Sheet from the burger, closes on Esc and returns focus', async () => {
    renderFrame('/laws');
    const burger = screen.getByRole('button', { name: 'Open menu' });
    burger.focus();
    fireEvent.click(burger);

    const dialog = await screen.findByRole('dialog', { name: 'Menu' });
    expect(within(dialog).getByRole('link', { name: 'Laws' })).toBeInTheDocument();
    expect(dialog.className).toContain('data-[side=left]:w-60');

    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull());
    await waitFor(() => expect(burger).toHaveFocus());
  });
});

describe('top strip wordmark', () => {
  it('uses the display size only from 1500 px and clips instead of overlapping', () => {
    localStorage.setItem('agora.ui', 'preview');
    renderFrame('/laws');
    const classes = screen.getByRole('link', { name: 'AGORA BENCH' }).className.split(/\s+/);
    expect(classes).toContain('min-[1500px]:text-display');
    expect(classes).not.toContain('md:text-display');
    expect(classes).toEqual(expect.arrayContaining(['min-w-0', 'truncate']));
    const badge = screen.getByTitle('Preview');
    expect(badge.className).toContain('max-md:hidden');
    expect(badge.className).toContain('size-6');
    expect(badge.className).toContain('min-[1500px]:px-1.5');
  });

  it('names the search button from its visible text', () => {
    renderFrame('/laws');
    const search = screen.getByRole('button', { name: /search/i });
    expect(search).not.toHaveAttribute('aria-label');
    expect(search).toHaveAttribute('aria-keyshortcuts', 'Meta+K Control+K');
    expect(search.querySelector('kbd')).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('footer bar', () => {
  const NOW = Date.parse('2026-12-17T12:00:00Z');
  const clock = (over: Partial<Clock>): Clock => ({
    tick: 4394,
    lastTickAt: '2026-12-17T11:00:00Z',
    intervalMs: 5_400_000,
    nextTickAt: '2026-12-17T12:17:00Z',
    state: 'live',
    ...over,
  });

  async function footer(c: Clock) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    stubFetch({ '/clock': c });
    wrap(<FooterBar />);
    return screen.findByRole('contentinfo');
  }

  it('shows the live tick and minutes to the next tick', async () => {
    const el = await footer(clock({}));
    await waitFor(() => expect(el.textContent).toContain('Live · tick 4,394 · next tick in 17 min'));
  });

  it('shows paused without a next tick', async () => {
    const el = await footer(clock({ state: 'paused' }));
    await waitFor(() => expect(el.textContent).toContain('Paused · tick 4,394'));
    expect(el.textContent).not.toContain('next tick');
  });

  it('shows a neutral dash while the clock is pending and the error copy only on failure', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
    const { unmount } = wrap(<FooterBar />);
    const el = await screen.findByRole('contentinfo');
    expect(el.textContent).not.toContain('unavailable');
    expect(el.textContent).toContain('–');
    unmount();
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('down'))));
    wrap(<FooterBar />);
    await waitFor(() => expect(screen.getByRole('contentinfo').textContent).toContain('Tick clock unavailable'));
  });

  it('treats a live clock long past its next tick as late', async () => {
    const el = await footer(clock({ nextTickAt: '2026-12-17T10:00:00Z', intervalMs: 3_600_000 }));
    await waitFor(() => expect(el.textContent).toContain('Late · tick 4,394 · next tick due now'));
  });

  it('counts minutes only, even past an hour', async () => {
    const el = await footer(clock({ nextTickAt: '2026-12-17T13:27:00Z' }));
    await waitFor(() => expect(el.textContent).toContain('next tick in 87 min'));
  });

  it('shows late as due now', async () => {
    const el = await footer(clock({ state: 'late', nextTickAt: '2026-12-17T11:50:00Z' }));
    await waitFor(() => expect(el.textContent).toContain('Late · tick 4,394 · next tick due now'));
  });
});

describe('live ticker', () => {
  const events = [
    { id: 1, type: 'vote', agentName: 'A', title: 'A voted', createdAt: '2026-12-17T11:00:00Z' },
    { id: 2, type: 'bill_enacted', agentName: null, title: 'Bill X enacted', createdAt: '2026-12-17T11:00:00Z' },
  ];

  it('animates by default', async () => {
    stubFetch({ '/activity': { events } });
    wrap(<LiveStrip />);
    const track = await screen.findByTestId('ticker-track');
    expect(track.getAttribute('style')).toContain('animation');
    expect(screen.getByRole('region', { name: 'Live ticker' })).toHaveAttribute('aria-live', 'off');
  });

  it('has no animation style and no pause control under reduced motion', async () => {
    stubMatchMedia(true);
    stubFetch({ '/activity': { events } });
    wrap(<LiveStrip />);
    await screen.findByText(/BILL_ENACTED: Bill X enacted/);
    expect(screen.queryByTestId('ticker-track')).toBeNull();
    expect(document.querySelector('[style*="animation"]')).toBeNull();
    expect(screen.queryByRole('button', { name: /ticker/i })).toBeNull();
    await act(async () => {});
  });
});
