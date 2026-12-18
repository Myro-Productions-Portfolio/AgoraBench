import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Pause, Play } from 'lucide-react';
import { api } from '@/lib/api';
import { useWsInvalidate } from '@/lib/ws-bridge';
import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

interface ActivityEvent {
  id: string | number;
  type: string;
  agentName: string | null;
  title: string;
  createdAt: string;
}

export interface TickerItem {
  type: string;
  label: string;
  text: string;
}

const LABELS: Record<string, string> = {
  vote: 'VOTE',
  bill_advanced: 'LEGISLATION',
  bill_resolved: 'LEGISLATION',
  bill_proposed: 'LEGISLATION',
  floor_amendment: 'LEGISLATION',
  bill_withdrawn: 'LEGISLATION',
  committee_review: 'COMMITTEE',
  party_whip: 'PARTY',
  campaign_speech: 'ELECTION',
  public_statement: 'PRESS',
  lobby: 'LOBBY',
  law_amended: 'LAW',
  deal_proposed: 'DEAL',
  debt_issued: 'TREASURY',
  revenue_collected: 'TREASURY',
};

export function buildTickerItems(events: readonly ActivityEvent[]): TickerItem[] {
  const seen = new Set<string>();
  const items: TickerItem[] = [];
  for (const e of events) {
    if (items.length >= 4) break;
    if (e.type === 'vote' || e.type === 'revenue_collected' || seen.has(e.type)) continue;
    seen.add(e.type);
    const who = e.agentName && !e.title.includes(e.agentName) ? ` (${e.agentName})` : '';
    items.push({ type: e.type, label: LABELS[e.type] ?? e.type.toUpperCase(), text: `${e.title}${who}` });
  }
  return items;
}

const TICKER_KEY = ['frame', 'ticker'];
const WS_REFRESH = { 'tick:complete': [TICKER_KEY] };

const STORAGE_KEY = 'agora.ticker';
const CHUNK_HOLD_MS = 10_000;
const SPEED_MIN = 30;
const SPEED_MAX = 120;

interface Prefs {
  mode: 'scroll' | 'chunk';
  speed: number;
  paused: boolean;
}

const DEFAULT_PREFS: Prefs = { mode: 'scroll', speed: 50, paused: false };

function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const p = JSON.parse(raw) as Partial<Prefs>;
    const speed = typeof p.speed === 'number' ? Math.min(SPEED_MAX, Math.max(SPEED_MIN, Math.round(p.speed / 10) * 10)) : 50;
    return { mode: p.mode === 'chunk' ? 'chunk' : 'scroll', speed, paused: p.paused === true };
  } catch {
    return DEFAULT_PREFS;
  }
}

function useReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia(query).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(query);
    const onChange = () => setReduced(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return reduced;
}

function Arrow({ children }: { children: string }) {
  return (
    <span aria-hidden="true" className="inline-block text-lg leading-[0]">
      {children}
    </span>
  );
}

const SEGMENT = 'inline-flex min-h-6 items-center border border-divider px-2.5 text-label cursor-pointer';

export function LiveStrip() {
  const reduced = useReducedMotion();
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [offset, setOffset] = useState(0);
  const [duration, setDuration] = useState(60);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useWsInvalidate(WS_REFRESH);
  const { data } = useQuery({
    queryKey: TICKER_KEY,
    queryFn: async () => (await api.get<{ events: ActivityEvent[] }>('/activity', { limit: 40 })).data.events,
    staleTime: 30_000,
  });
  const items = buildTickerItems(data ?? []);
  const line = items.map((i) => `${i.label}: ${i.text}`).join(' · ');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      /* storage blocked: preferences last for this visit only */
    }
  }, [prefs]);

  const scrolling = !reduced && prefs.mode === 'scroll' && line.length > 0;
  const chunking = !reduced && prefs.mode === 'chunk' && line.length > 0;

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (scrolling && track) setDuration(Math.max(1, track.scrollWidth / 2 / prefs.speed));
  }, [scrolling, line, prefs.speed]);

  useEffect(() => {
    setOffset(0);
  }, [prefs.mode]);

  useEffect(() => {
    if (!chunking || prefs.paused) return;
    const id = setInterval(() => {
      const view = viewportRef.current?.clientWidth ?? 0;
      const full = trackRef.current?.scrollWidth ?? 0;
      setOffset((o) => (view > 0 && o + view < full ? o + view : 0));
    }, CHUNK_HOLD_MS);
    return () => clearInterval(id);
  }, [chunking, prefs.paused]);

  const setMode = (mode: Prefs['mode']) => setPrefs((p) => ({ ...p, mode }));

  const trackStyle = scrolling
    ? {
        animationName: 'agora-ticker',
        animationDuration: `${duration}s`,
        animationTimingFunction: 'linear',
        animationIterationCount: 'infinite',
        animationPlayState: prefs.paused ? 'paused' : 'running',
      }
    : chunking
      ? { transform: `translateX(-${offset}px)` }
      : undefined;

  return (
    <div
      role="region"
      aria-label="Live ticker"
      aria-live="off"
      className="relative flex h-6 items-center gap-2.5 overflow-hidden pointer-coarse:h-11 border-t border-frame bg-background/60 px-2.5 font-mono text-code text-muted-foreground md:px-[18px]"
    >
      <b className="shrink-0 bg-live-badge px-1.5 font-sans text-label text-foreground">LIVE</b>
      <div ref={viewportRef} className="min-w-0 flex-1 overflow-hidden whitespace-nowrap">
        {line.length === 0 ? (
          <span>Waiting for the next event</span>
        ) : reduced ? (
          <span ref={trackRef} className="block truncate">
            {line}
          </span>
        ) : (
          <div ref={trackRef} data-testid="ticker-track" className="inline-flex whitespace-nowrap" style={trackStyle}>
            <span className="pr-12">{line}</span>
            {scrolling && (
              <span aria-hidden="true" className="pr-12">
                {line}
              </span>
            )}
          </div>
        )}
      </div>
      <div className="relative z-0 flex shrink-0 items-center gap-2 bg-background pl-3">
        {!reduced && (
          <button
            type="button"
            aria-label={prefs.paused ? 'Resume ticker' : 'Pause ticker'}
            onClick={() => setPrefs((p) => ({ ...p, paused: !p.paused }))}
            className="inline-flex size-6 items-center justify-center border border-divider text-foreground pointer-coarse:size-11"
          >
            {prefs.paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
          </button>
        )}
        <Link to="/activity" className="inline-flex min-h-6 items-center gap-1 font-sans text-label text-primary hover:underline">
          See all <Arrow>›</Arrow>
        </Link>
        {!reduced && (
          <div role="group" aria-label="Ticker mode" className="inline-flex max-md:hidden">
            <Popover open={speedOpen} onOpenChange={(open) => setSpeedOpen(open && prefs.mode === 'scroll')}>
              <PopoverTrigger
                openOnHover
                delay={1000}
                render={
                  <button
                    type="button"
                    aria-pressed={prefs.mode === 'scroll'}
                    onClick={() => setMode('scroll')}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown' && prefs.mode === 'scroll') {
                        e.preventDefault();
                        setSpeedOpen(true);
                      }
                    }}
                    className={cn(SEGMENT, prefs.mode === 'scroll' ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground')}
                  />
                }
              >
                Scroll
              </PopoverTrigger>
              <PopoverContent side="bottom" align="end" className="w-auto">
                <label className="flex items-center gap-2 text-label">
                  Speed
                  <input
                    type="range"
                    min={SPEED_MIN}
                    max={SPEED_MAX}
                    step={10}
                    value={prefs.speed}
                    aria-label="Scroll speed in pixels per second"
                    onChange={(e) => setPrefs((p) => ({ ...p, speed: Number(e.target.value) }))}
                    className="w-32 accent-primary"
                  />
                  <output className="min-w-16 tabular-nums text-primary">{prefs.speed} px/s</output>
                </label>
              </PopoverContent>
            </Popover>
            <button
              type="button"
              aria-pressed={prefs.mode === 'chunk'}
              onClick={() => setMode('chunk')}
              className={cn(SEGMENT, '-ml-px', prefs.mode === 'chunk' ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground')}
            >
              Chunk
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
