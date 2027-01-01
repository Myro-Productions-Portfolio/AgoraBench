import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useWsInvalidate } from '@/lib/ws-bridge';
import { cn } from '@/lib/utils';
import { reopenConsentBanner } from '@core/client/lib/cookieConsent';

export interface Clock {
  tick: number;
  lastTickAt: string | null;
  intervalMs: number;
  nextTickAt: string | null;
  state: 'live' | 'paused' | 'late';
}

const CLOCK_KEY = ['frame', 'clock'];
const WS_REFRESH = { 'tick:complete': [CLOCK_KEY] };
const MINUTE_REFRESH_MS = 30_000;

export function clockLine(clock: Clock, now: number) {
  const nextMs = clock.nextTickAt ? Date.parse(clock.nextTickAt) : null;
  const stale = clock.state === 'live' && nextMs !== null && now > nextMs + clock.intervalMs;
  const kind: Clock['state'] = stale ? 'late' : clock.state;
  const state = kind === 'paused' ? 'Paused' : kind === 'late' ? 'Late' : 'Live';
  let next: string | null = null;
  if (kind !== 'paused' && nextMs !== null) {
    const mins = Math.ceil((nextMs - now) / 60_000);
    next = mins <= 0 ? 'next tick due now' : `next tick in ${mins} min`;
  }
  return { kind, state, tick: `tick ${clock.tick.toLocaleString('en-US')}`, next };
}

const DOT: Record<Clock['state'], string> = { live: 'bg-up', paused: 'bg-soon', late: 'bg-down' };
const LINK = 'inline-flex min-h-6 items-center hover:text-primary pointer-coarse:min-h-11';

export function FooterBar() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), MINUTE_REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  useWsInvalidate(WS_REFRESH);
  const { data: clock, isError } = useQuery({
    queryKey: CLOCK_KEY,
    queryFn: async () => (await api.get<Clock>('/clock')).data,
    staleTime: 15_000,
    refetchInterval: 60_000,
  });
  const line = clock ? clockLine(clock, now) : null;

  return (
    <footer className="flex h-7 items-center gap-4 pointer-coarse:h-11 overflow-hidden border-t border-frame bg-rail px-2.5 text-label font-normal normal-case tracking-normal whitespace-nowrap text-muted-foreground md:px-[18px] max-md:gap-2.5">
      <span className="flex items-center gap-1.5">
        <span aria-hidden="true" className={cn('block size-2', line ? DOT[line.kind] : 'bg-divider')} />
        {line ? (
          <>
            <span>
              {line.state} · {line.tick}
            </span>
            {line.next && <span className="max-md:hidden">{` · ${line.next}`}</span>}
          </>
        ) : (
          <span>{isError ? 'Tick clock unavailable' : '–'}</span>
        )}
      </span>
      <nav aria-label="Legal" className="ml-auto flex gap-4 max-md:gap-2.5">
        <Link to="/privacy" className={LINK}>
          Privacy
        </Link>
        <Link to="/terms" className={LINK}>
          Terms
        </Link>
        <button type="button" onClick={reopenConsentBanner} className={LINK}>
          Cookie settings
        </button>
      </nav>
    </footer>
  );
}
