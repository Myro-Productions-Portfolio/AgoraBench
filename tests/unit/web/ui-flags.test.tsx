import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { bootUiFlags, useUiMode, resetUiFlagsForTests, UI_FLAGS_TIMEOUT_MS } from '@/lib/ui-flags';

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: () => Promise.resolve(body),
  } as Response);
}

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/laws');
  resetUiFlagsForTests();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useUiMode', () => {
  it('is new for every flaggable page when the owner preview is set', async () => {
    localStorage.setItem('agora.ui', 'preview');
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ success: true, data: { pages: {} } })));
    bootUiFlags();
    const { result } = renderHook(() => useUiMode('laws'));
    expect(result.current).toBe('new');
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
  });

  it('is new when the flags say so', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ success: true, data: { pages: { laws: 'new' } } })));
    bootUiFlags();
    const { result } = renderHook(() => useUiMode('laws'));
    expect(result.current).toBe('pending');
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current).toBe('new');
  });

  it('is old for a page the flags do not mention', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ success: true, data: { pages: { laws: 'new' } } })));
    bootUiFlags();
    const { result } = renderHook(() => useUiMode('not-found'));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current).toBe('old');
  });

  it('falls back to old after 1.5 s when the fetch never resolves', () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
    bootUiFlags();
    const { result } = renderHook(() => useUiMode('laws'));
    expect(result.current).toBe('pending');
    act(() => {
      vi.advanceTimersByTime(UI_FLAGS_TIMEOUT_MS - 1);
    });
    expect(result.current).toBe('pending');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe('old');
  });

  it('falls back to old when the fetch returns 500', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ success: false, error: 'boom' }, 500)));
    bootUiFlags();
    const { result } = renderHook(() => useUiMode('laws'));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current).toBe('old');
  });

  it('falls back to old when the fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
    bootUiFlags();
    const { result } = renderHook(() => useUiMode('laws'));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current).toBe('old');
  });
});

describe('bootUiFlags url handling', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
  });

  it('?ui=new sets the preview and strips the param', () => {
    window.history.replaceState(null, '', '/laws?ui=new&page=2#top');
    bootUiFlags();
    expect(localStorage.getItem('agora.ui')).toBe('preview');
    expect(window.location.pathname + window.location.search + window.location.hash).toBe('/laws?page=2#top');
  });

  it('?ui=old clears the preview', () => {
    localStorage.setItem('agora.ui', 'preview');
    window.history.replaceState(null, '', '/laws?ui=old');
    bootUiFlags();
    expect(localStorage.getItem('agora.ui')).toBeNull();
    expect(window.location.search).toBe('');
  });

  it('leaves other ui values alone', () => {
    window.history.replaceState(null, '', '/laws?ui=weird');
    bootUiFlags();
    expect(localStorage.getItem('agora.ui')).toBeNull();
    expect(window.location.search).toBe('?ui=weird');
  });
});
