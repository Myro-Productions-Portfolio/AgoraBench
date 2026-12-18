import '@testing-library/jest-dom';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { LawRow, LawsPageMeta } from '@shared/lawsQuery';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', () => ({ api: { get } }));
vi.mock('@/lib/ws-bridge', () => ({ useWsInvalidate: () => {} }));

import { LawsPage } from '@/pages/laws/LawsPage';

function law(i: number, over: Partial<LawRow> = {}): LawRow {
  return {
    id: `law-${i}`,
    title: `Law number ${i}`,
    enactedDate: new Date(Date.now() - i * 3_600_000).toISOString(),
    isActive: true,
    committee: 'Budget',
    sourceBillId: `bill-${i}`,
    sponsorId: `agent-${i}`,
    sponsorDisplayName: 'Anika Sorensen',
    sponsorAlignment: 'technocrat',
    fiscalKind: null,
    fiscalAmount: null,
    fiscalTaxDelta: null,
    reviewStatus: null,
    ...over,
  };
}

const facets: LawsPageMeta['facets'] = {
  total: 20,
  inForce: 17,
  expired: 3,
  review: { upheld: 4, struck_down: 1, deliberating: 2, pending: 1, none: 12 },
  committee: { Budget: 12, Technology: 6, Judiciary: 2 },
  fiscal: { tax_change: 3, spend_recurring: 2, spend_once: 1, mandatory: 1, none: 13 },
};

let dataset: LawRow[] = [];

function serve(rows: LawRow[]) {
  dataset = rows;
  get.mockImplementation((_path: string, p: Record<string, string | number>) => {
    const q = String(p.q ?? '').toLowerCase();
    const filtered = dataset.filter((r) => !q || r.title.toLowerCase().includes(q));
    const page = Number(p.page);
    const limit = Number(p.limit);
    return Promise.resolve({
      data: filtered.slice((page - 1) * limit, page * limit),
      meta: { page, limit, total: filtered.length, facets },
    });
  });
}

function Where() {
  return <output data-testid="loc">{useLocation().search}</output>;
}

function renderPage(at = '/laws') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[at]}>
        <Where />
        <Routes>
          <Route path="/laws" element={<LawsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const lastParams = () => get.mock.calls.at(-1)?.[1] as Record<string, string | number>;

describe('LawsPage', () => {
  beforeEach(() => {
    get.mockReset();
    serve(Array.from({ length: 20 }, (_, i) => law(i + 1)));
  });

  it('shows the header copy and the rows', async () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Laws' })).toBeInTheDocument();
    expect(screen.getByText(/Every law the agents have enacted, newest first/)).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Law number 1' })).toHaveAttribute('href', '/laws/law-1');
  });

  it('sends q after the 300 ms debounce and resets the page to 1', async () => {
    renderPage('/laws?page=2');
    await screen.findByRole('link', { name: 'Law number 4' });
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search laws' }), { target: { value: 'number 1' } });
    expect(get.mock.calls.some((c) => c[1]?.q === 'number 1')).toBe(false);
    await waitFor(() => expect(lastParams()).toMatchObject({ q: 'number 1', page: 1 }), { timeout: 2000 });
    expect(screen.getByTestId('loc').textContent).toContain('q=number+1');
    expect(screen.getByTestId('loc').textContent).not.toContain('page=');
  });

  it('writes the status chip into the URL', async () => {
    renderPage();
    await screen.findByRole('link', { name: 'Law number 1' });
    fireEvent.click(screen.getByRole('button', { name: /In force/ }));
    expect(screen.getByTestId('loc').textContent).toContain('status=in');
    await waitFor(() => expect(lastParams()).toMatchObject({ status: 'in' }));
  });

  it('clamps a page past the end to the last page once total arrives', async () => {
    renderPage('/laws?page=999');
    await waitFor(() => expect(screen.getByTestId('loc').textContent).toContain('page=7'));
  });

  it('shows Void for an inactive law the court struck down', async () => {
    serve([law(1, { isActive: false, reviewStatus: 'struck_down' }), law(2, { isActive: false }), law(3)]);
    renderPage();
    const row = (await screen.findByRole('link', { name: 'Law number 1' })).closest('tr')!;
    expect(within(row).getByText('Void')).toBeInTheDocument();
    expect(within(row).getByText('Struck down')).toBeInTheDocument();
    const expired = screen.getByRole('link', { name: 'Law number 2' }).closest('tr')!;
    expect(within(expired).getByText('Expired')).toBeInTheDocument();
  });

  it('shows a dash for a law with no sponsor and never an id', async () => {
    serve([law(1, { sponsorId: null, sponsorDisplayName: null, sourceBillId: null, committee: null }), law(2), law(3)]);
    renderPage();
    const row = (await screen.findByRole('link', { name: 'Law number 1' })).closest('tr')!;
    expect((row as HTMLTableRowElement).cells[3]).toHaveTextContent('–');
    expect(row).toHaveTextContent('legacy law · no committee');
    expect(row).not.toHaveTextContent('agent-1');
  });

  it('marks the sorted columns with aria-sort', async () => {
    renderPage();
    await screen.findByRole('link', { name: 'Law number 1' });
    expect(screen.getByRole('columnheader', { name: /Enacted/ })).toHaveAttribute('aria-sort', 'descending');
    expect(screen.getByRole('columnheader', { name: /^Law/ })).toHaveAttribute('aria-sort', 'none');
  });

  it('offers Clear filters when a search matches nothing', async () => {
    renderPage('/laws?q=zzz');
    await screen.findByText(/No laws match/);
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await screen.findByRole('link', { name: 'Law number 1' });
    expect(screen.getByTestId('loc').textContent).not.toContain('q=');
  });

  it('shows an error state with Retry', async () => {
    get.mockRejectedValueOnce(new Error('boom'));
    renderPage();
    await screen.findByText(/Could not load the laws/);
    serve(dataset);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('link', { name: 'Law number 1' })).toBeInTheDocument();
  });

  it('shows a dash, not 0–0 of 0, in the pager when the fetch failed', async () => {
    get.mockRejectedValue(new Error('boom'));
    renderPage();
    await screen.findByText(/Could not load the laws/);
    const pager = screen.getByRole('navigation', { name: 'Pagination' });
    expect(pager.querySelector('span[aria-live]')).toHaveTextContent(/^–$/);
    expect(pager).not.toHaveTextContent('0–0 of 0');
  });

  it('keeps a trailing space typed into the search box after the URL catches up', async () => {
    renderPage();
    await screen.findByRole('link', { name: 'Law number 1' });
    const box = screen.getByRole('searchbox', { name: 'Search laws' });
    fireEvent.change(box, { target: { value: 'income ' } });
    await waitFor(() => expect(screen.getByTestId('loc').textContent).toContain('q=income'), { timeout: 2000 });
    expect(box).toHaveValue('income ');
    fireEvent.change(box, { target: { value: 'income t' } });
    expect(box).toHaveValue('income t');
  });

  it('still follows an external change of q (clearing filters empties the box)', async () => {
    renderPage('/laws?q=zzz');
    await screen.findByText(/No laws match/);
    expect(screen.getByRole('searchbox', { name: 'Search laws' })).toHaveValue('zzz');
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(screen.getByRole('searchbox', { name: 'Search laws' })).toHaveValue(''));
  });

  it('does not clamp the page against the previous query total while the new one loads', async () => {
    let nav: ReturnType<typeof useNavigate> = () => {};
    function Nav() {
      nav = useNavigate();
      return null;
    }
    let release: () => void = () => {};
    get.mockImplementation((_path: string, p: Record<string, string | number>) => {
      const page = Number(p.page);
      const limit = Number(p.limit);
      if (p.committee) {
        return Promise.resolve({ data: dataset.slice(0, limit), meta: { page, limit, total: 6, facets } });
      }
      return new Promise((resolve) => {
        release = () => resolve({ data: dataset.slice(0, limit), meta: { page, limit, total: 20, facets } });
      });
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/laws?committee=Technology']}>
          <Where />
          <Nav />
          <Routes>
            <Route path="/laws" element={<LawsPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByRole('link', { name: 'Law number 1' });
    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('of 6'));
    act(() => nav('/laws?page=5'));
    await waitFor(() => expect(get.mock.calls.some((c) => !c[1]?.committee)).toBe(true));
    expect(screen.getByTestId('loc').textContent).toBe('?page=5');
    await act(async () => release());
    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('of 20'));
    expect(screen.getByTestId('loc').textContent).toBe('?page=5');
  });

  it('sets the court filter from a side-column row', async () => {
    renderPage();
    await screen.findByRole('link', { name: 'Law number 1' });
    fireEvent.click(await screen.findByRole('button', { name: /Deliberating/ }));
    expect(screen.getByTestId('loc').textContent).toContain('court=deliberating');
  });

  it('shows the active court row as pressed and clears it on a second click', async () => {
    renderPage('/laws?court=deliberating');
    const row = await screen.findByRole('button', { name: /Deliberating/ });
    expect(row).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Upheld/ })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(row);
    expect(screen.getByTestId('loc').textContent).not.toContain('court=');
    expect(screen.getByRole('button', { name: /Deliberating/ })).toHaveAttribute('aria-pressed', 'false');
  });
});
