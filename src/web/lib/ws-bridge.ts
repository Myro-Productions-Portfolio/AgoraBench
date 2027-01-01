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
    const trailing = new Map<string, ReturnType<typeof setTimeout>>();

    const run = (id: string, key: QueryKey) => {
      lastRun.set(id, Date.now());
      void client.invalidateQueries({ queryKey: key });
    };

    const unsubs = Object.entries(map).map(([event, keys]) =>
      subscribe(event, () => {
        for (const key of keys ?? []) {
          const id = JSON.stringify(key);
          if (trailing.has(id)) continue;
          const wait = (lastRun.get(id) ?? -Infinity) + WS_INVALIDATE_MIN_GAP_MS - Date.now();
          if (wait <= 0) {
            run(id, key);
            continue;
          }
          trailing.set(
            id,
            setTimeout(() => {
              trailing.delete(id);
              run(id, key);
            }, wait),
          );
        }
      }),
    );
    return () => {
      unsubs.forEach((fn) => fn());
      trailing.forEach((t) => clearTimeout(t));
    };
    // map is expected to be a stable module-level constant
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, subscribe]);
}
