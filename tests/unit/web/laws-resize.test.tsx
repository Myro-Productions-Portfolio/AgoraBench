import '@testing-library/jest-dom';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const get = vi.hoisted(() => vi.fn());
const size = vi.hoisted(() => ({ value: 7 }));
vi.mock('@/lib/api', () => ({ api: { get } }));
vi.mock('@/lib/ws-bridge', () => ({ useWsInvalidate: () => {} }));
vi.mock('@/components/data/useFitRows', () => ({ useFitRows: () => size.value }));

import { MAX_LIMIT } from '@shared/lawsQuery';
import { LawsPage } from '@/pages/laws/LawsPage';

const facets = {
  total: 100,
  inForce: 90,
  expired: 10,
  review: { upheld: 0, struck_down: 0, deliberating: 0, pending: 0, none: 100 },
  committee: {},
  fiscal: { tax_change: 0, spend_recurring: 0, spend_once: 0, mandatory: 0, none: 100 },
};

function Where() {
  return (
    <>
      <output data-testid="loc">{useLocation().search}</output>
      <output data-testid="nav">{useNavigationType()}</output>
    </>
  );
}

function ui() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/laws?page=5']}>
        <Where />
        <Routes>
          <Route path="/laws" element={<LawsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('LawsPage page size changes', () => {
  beforeEach(() => {
    get.mockReset();
    get.mockImplementation((_p: string, p: { page: number; limit: number }) =>
      Promise.resolve({ data: [], meta: { page: p.page, limit: p.limit, total: 100, facets } }),
    );
  });

  it('re-maps page 5 at 7 rows (row 29) to page 3 at 10 rows (rows 21-30) with replace', async () => {
    size.value = 7;
    const { rerender } = render(ui());
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.getByTestId('loc').textContent).toBe('?page=5');
    size.value = 10;
    rerender(ui());
    await waitFor(() => expect(screen.getByTestId('loc').textContent).toBe('?page=3'));
    expect(screen.getByTestId('nav')).toHaveTextContent('REPLACE');
  });

  it('never asks for more rows than the server will page', async () => {
    size.value = 400;
    render(ui());
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(get.mock.calls.every((c) => c[1].limit <= MAX_LIMIT)).toBe(true);
    expect(get.mock.calls.at(-1)?.[1].limit).toBe(MAX_LIMIT);
  });

  it('has no 8-row floor class on the table wrapper', async () => {
    size.value = 7;
    const { container } = render(ui());
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(container.innerHTML).not.toContain('fit-min-sm');
  });
});
