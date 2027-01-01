import { describe, it, expect, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const bus = vi.hoisted(() => ({ handlers: new Map<string, (d: unknown) => void>() }));

vi.mock('@core/client/lib/useWebSocket', () => ({
  useWebSocket: () => ({
    isConnected: true,
    subscribe: (event: string, fn: (d: unknown) => void) => {
      bus.handlers.set(event, fn);
      return () => bus.handlers.delete(event);
    },
  }),
}));

import { useWsInvalidate, WS_INVALIDATE_MIN_GAP_MS } from '@/lib/ws-bridge';

const MAP = { 'bill:resolved': [['laws']] };

function setup() {
  const client = new QueryClient();
  const spy = vi.spyOn(client, 'invalidateQueries').mockResolvedValue();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = renderHook(() => useWsInvalidate(MAP), { wrapper });
  return { spy, hook };
}

const fire = () => act(() => bus.handlers.get('bill:resolved')!({}));

afterEach(() => {
  vi.useRealTimers();
});

describe('useWsInvalidate', () => {
  it('invalidates on the leading edge, then once more after a burst', () => {
    vi.useFakeTimers();
    const { spy } = setup();
    fire();
    expect(spy).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(500));
    fire();
    act(() => vi.advanceTimersByTime(500));
    fire();
    expect(spy).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(WS_INVALIDATE_MIN_GAP_MS - 1000 - 1));
    expect(spy).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(1));
    expect(spy).toHaveBeenCalledTimes(2);
    act(() => vi.advanceTimersByTime(10_000));
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('drops a pending trailing call on unmount', () => {
    vi.useFakeTimers();
    const { spy, hook } = setup();
    fire();
    fire();
    hook.unmount();
    act(() => vi.advanceTimersByTime(5000));
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
