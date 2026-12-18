import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

export const URL_STATE_KEYS = ['q', 'status', 'committee', 'court', 'sort', 'page'] as const;
export type UrlStateKey = (typeof URL_STATE_KEYS)[number];
export type UrlState = Record<UrlStateKey, string>;

export function useUrlState(): [UrlState, (patch: Partial<UrlState>) => void] {
  const [params, setParams] = useSearchParams();

  const state = useMemo(() => {
    const out = {} as UrlState;
    for (const k of URL_STATE_KEYS) out[k] = params.get(k) ?? '';
    return out;
  }, [params]);

  const update = useCallback(
    (patch: Partial<UrlState>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const k of URL_STATE_KEYS) {
            if (!(k in patch)) continue;
            const v = patch[k];
            if (v) next.set(k, v);
            else next.delete(k);
          }
          if (!('page' in patch)) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  return [state, update];
}
