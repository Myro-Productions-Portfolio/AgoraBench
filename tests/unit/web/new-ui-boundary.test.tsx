import '@testing-library/jest-dom';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { lazy, Suspense } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/lib/ui-flags', () => ({ useUiMode: () => 'new' }));
vi.mock('../../../src/core/client/components/Layout', () => ({ Layout: () => null }));

import { NewUiBoundary, isChunkLoadError } from '../../../src/core/client/components/NewUiBoundary';
import { FlagPage } from '../../../src/core/client/components/FlagRoute';

const reload = vi.fn();

function chunkFailure() {
  return lazy(() => Promise.reject(new Error('Failed to fetch dynamically imported module: /assets/LawsPage-abc.js')));
}

function Boom(): never {
  throw new Error('render exploded');
}

beforeEach(() => {
  reload.mockReset();
  sessionStorage.clear();
  vi.stubGlobal('location', { ...window.location, reload });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('isChunkLoadError', () => {
  it('recognises chunk and dynamic-import failures only', () => {
    expect(isChunkLoadError(new Error('Failed to fetch dynamically imported module: x'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(Object.assign(new Error('x'), { name: 'ChunkLoadError' }))).toBe(true);
    expect(isChunkLoadError(new Error('render exploded'))).toBe(false);
    expect(isChunkLoadError('nope')).toBe(false);
  });
});

describe('NewUiBoundary', () => {
  it('reloads exactly once on a chunk-load failure and renders nothing meanwhile', async () => {
    const Broken = chunkFailure();
    const { container } = render(
      <NewUiBoundary fallback={<p>legacy</p>}>
        <Suspense fallback={null}>
          <Broken />
        </Suspense>
      </NewUiBoundary>,
    );
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('legacy')).toBeNull();
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the legacy fallback and logs when a second chunk failure follows a reload', async () => {
    sessionStorage.setItem('agora.chunk-reload', String(Date.now()));
    const Broken = chunkFailure();
    render(
      <NewUiBoundary fallback={<p>legacy</p>}>
        <Suspense fallback={null}>
          <Broken />
        </Suspense>
      </NewUiBoundary>,
    );
    expect(await screen.findByText('legacy')).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });

  it('shows the legacy fallback for any other render error without reloading', () => {
    render(
      <NewUiBoundary fallback={<p>legacy</p>}>
        <Boom />
      </NewUiBoundary>,
    );
    expect(screen.getByText('legacy')).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });
});

describe('FlagPage with a failing new page', () => {
  it('renders the old element when the new page throws', () => {
    render(
      <MemoryRouter>
        <FlagPage id="laws" old={<p>old laws</p>} next={<Boom />} />
      </MemoryRouter>,
    );
    expect(screen.getByText('old laws')).toBeInTheDocument();
  });
});
