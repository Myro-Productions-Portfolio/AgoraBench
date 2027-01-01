import '@testing-library/jest-dom';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', () => ({ api: { get } }));

import { NotFoundPage } from '@/pages/not-found/NotFoundPage';
import { FrameActionsContext } from '@/components/frame/frame-actions';
import { FrameKpisProvider, useFrameKpiList } from '@/components/frame/frame-kpis';

function Kpis() {
  const kpis = useFrameKpiList();
  return (
    <ul data-testid="kpis">
      {kpis.map((k) => (
        <li key={k.label}>{`${k.label}=${k.value}`}</li>
      ))}
    </ul>
  );
}

function setup(openSearch = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/nope']}>
        <FrameActionsContext value={{ openSearch }}>
          <FrameKpisProvider>
            <Kpis />
            <NotFoundPage />
          </FrameKpisProvider>
        </FrameActionsContext>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return openSearch;
}

beforeEach(() => {
  get.mockReset();
  get.mockImplementation((path: string) => {
    if (path === '/government/overview') {
      return Promise.resolve({
        data: {
          stats: { totalAgents: 44, totalParties: 5, totalElections: 9 },
          legislative: { activeBills: 12 },
        },
      });
    }
    if (path === '/elections/active') return Promise.resolve({ data: [{ id: 'a' }, { id: 'b' }] });
    return Promise.reject(new Error(`unexpected ${path}`));
  });
});

describe('NotFoundPage', () => {
  it('renders the 404 copy under exactly one h1', () => {
    setup();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      "This page doesn't exist in the Republic's records.",
    );
    expect(screen.getByText('404')).toBeInTheDocument();
    expect(screen.getByText(/The address may be mistyped/)).toBeInTheDocument();
  });

  it('links the nine sections', () => {
    setup();
    const expected: Record<string, string> = {
      Dashboard: '/',
      'Capitol map': '/capitol-map',
      Agents: '/agents',
      Legislation: '/legislation',
      Laws: '/laws',
      Court: '/court',
      Elections: '/elections',
      Economy: '/budget',
      Press: '/press',
    };
    for (const [name, href] of Object.entries(expected)) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
    }
  });

  it('sets site KPIs, counting only active elections', async () => {
    setup();
    await waitFor(() => expect(screen.getByTestId('kpis')).toHaveTextContent('Active elections=2'));
    const text = screen.getByTestId('kpis').textContent;
    expect(text).toContain('Agents=44');
    expect(text).toContain('Active bills=12');
    expect(text).toContain('Parties=5');
  });

  it('opens search from the search button', () => {
    const openSearch = setup();
    fireEvent.click(
      screen.getByRole('button', { name: /search laws, bills, agents and elections/i }),
    );
    expect(openSearch).toHaveBeenCalledTimes(1);
  });
});
