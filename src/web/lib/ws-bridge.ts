import { useEffect } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useWebSocket } from '@core/client/lib/useWebSocket';

export const WS_INVALIDATE_MIN_GAP_MS = 2000;

export type WsInvalidateMap = Partial<Record<string, QueryKey[]>>;

export function useWsInvalidate(map: WsInvalidateMap): void {
  const client = useQueryClient();
  const { subscribe } = useWebSocket();

  useEffect(() => {
    const lastRun = new Map<string, number>();
    const unsubs = Object.entries(map).map(([event, keys]) =>
      subscribe(event, () => {
        const now = Date.now();
        for (const key of keys ?? []) {
          const id = JSON.stringify(key);
          if (now - (lastRun.get(id) ?? -Infinity) < WS_INVALIDATE_MIN_GAP_MS) continue;
          lastRun.set(id, now);
          void client.invalidateQueries({ queryKey: key });
        }
      }),
    );
    return () => unsubs.forEach((fn) => fn());
    // map is expected to be a stable module-level constant
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, subscribe]);
}
