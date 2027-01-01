import { useRef } from 'react';
import { cn } from '@/lib/utils';
import { THRESHOLD, verdict, type PairKind } from './contrast';
import { ROLE_PAIRS, TEXT_PAIRS, UI_PAIRS, type PairSpec } from './pairs';
import { useMeasure } from './useMeasure';
import { Block, Section } from './parts';

function RoleCard({ pair }: { pair: PairSpec }) {
  const ref = useRef<HTMLDivElement>(null);
  const m = useMeasure(ref);
  const result = m ? verdict(m.ratio, pair.kind) : null;
  return (
    <div className="border border-border">
      <div ref={ref} className={cn('flex h-20 items-end justify-between p-3', pair.surface, pair.ink)}>
        <span className="font-sans text-kpi-num">Aa</span>
        {m && (
          <span className="font-mono text-code" data-testid="ratio">
            {m.ratio.toFixed(2)}:1 {result === 'pass' ? 'AA' : 'FLAG'}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-0.5 bg-card p-3">
        <span className="text-title text-card-foreground">{pair.name}</span>
        <span className="font-mono text-code text-muted-foreground">{pair.tokens}</span>
        {m && (
          <span className="font-mono text-code text-muted-foreground">
            {m.surface} / {m.ink}
          </span>
        )}
      </div>
    </div>
  );
}

function ContrastRow({ pair }: { pair: PairSpec }) {
  const ref = useRef<HTMLDivElement>(null);
  const m = useMeasure(ref);
  const kind: PairKind = pair.kind;
  const flagged = m ? verdict(m.ratio, kind) === 'flag' : false;
  return (
    <tr data-flag={flagged ? 'true' : 'false'}>
      <td className="py-1.5 pr-3 text-body text-foreground">{pair.name}</td>
      <td className="py-1.5 pr-3 font-mono text-code text-muted-foreground">{pair.tokens}</td>
      <td className="py-1.5 pr-3">
        <div ref={ref} className={cn('flex h-7 w-24 items-center justify-center', pair.surface, pair.ink)}>
          {kind === 'text' ? <span className="text-title">Aa 12px</span> : <span className="h-1 w-14 bg-current" />}
        </div>
      </td>
      <td className="py-1.5 pr-3 font-mono text-code text-foreground">{m ? `${m.ratio.toFixed(2)}:1` : '...'}</td>
      <td className="py-1.5 pr-3 font-mono text-code text-muted-foreground">{THRESHOLD[kind]}:1</td>
      <td className={cn('py-1.5 text-title', flagged ? 'text-destructive' : 'text-up')}>
        {m ? (flagged ? 'FLAG: below minimum' : 'Pass') : ''}
      </td>
    </tr>
  );
}

function ContrastTable({ title, pairs, note }: { title: string; pairs: PairSpec[]; note: string }) {
  return (
    <Block title={title} note={note}>
      <div className="overflow-x-auto border border-border">
        <table className="w-full min-w-[640px] text-left">
          <thead>
            <tr className="bg-header-bar text-label uppercase text-foreground">
              <th className="px-0 py-1.5 pl-3 font-semibold">Pair</th>
              <th className="py-1.5 font-semibold">Tokens</th>
              <th className="py-1.5 font-semibold">Specimen</th>
              <th className="py-1.5 font-semibold">Ratio</th>
              <th className="py-1.5 font-semibold">Needs</th>
              <th className="py-1.5 font-semibold">Result</th>
            </tr>
          </thead>
          <tbody className="[&_td:first-child]:pl-3 [&_tr]:border-t [&_tr]:border-divider">
            {pairs.map((p) => (
              <ContrastRow key={p.tokens + p.ink} pair={p} />
            ))}
          </tbody>
        </table>
      </div>
    </Block>
  );
}

const SWATCHES: { name: string; token: string; cls: string }[] = [
  { name: 'Page', token: 'background', cls: 'bg-background' },
  { name: 'Rail', token: 'rail', cls: 'bg-rail' },
  { name: 'Panel', token: 'card', cls: 'bg-card' },
  { name: 'KPI card', token: 'kpi', cls: 'bg-kpi' },
  { name: 'Popover', token: 'popover', cls: 'bg-popover' },
  { name: 'Header bar', token: 'header-bar', cls: 'bg-header-bar' },
  { name: 'Ink', token: 'foreground', cls: 'bg-foreground' },
  { name: 'Ink secondary', token: 'muted-foreground', cls: 'bg-muted-foreground' },
  { name: 'Gold', token: 'primary / border', cls: 'bg-primary' },
  { name: 'Divider / input', token: 'divider', cls: 'bg-divider' },
  { name: 'Frame / ring', token: 'frame', cls: 'bg-frame' },
  { name: 'Up', token: 'up', cls: 'bg-up' },
  { name: 'Down / destructive', token: 'down', cls: 'bg-down' },
  { name: 'Coming soon', token: 'soon', cls: 'bg-soon' },
  { name: 'LIVE badge', token: 'live-badge', cls: 'bg-live-badge' },
  { name: 'Lead bar', token: 'story-lead-bar', cls: 'bg-story-lead-bar' },
  { name: 'Lead accent', token: 'story-lead-accent', cls: 'bg-story-lead-accent' },
  { name: 'Breaking bar', token: 'story-breaking-bar', cls: 'bg-story-breaking-bar' },
  { name: 'Breaking accent', token: 'story-breaking-accent', cls: 'bg-story-breaking-accent' },
  { name: 'Developing bar', token: 'story-developing-bar', cls: 'bg-story-developing-bar' },
  { name: 'Developing accent', token: 'story-developing-accent', cls: 'bg-story-developing-accent' },
  { name: 'Analysis bar', token: 'story-analysis-bar', cls: 'bg-story-analysis-bar' },
  { name: 'Analysis accent', token: 'story-analysis-accent', cls: 'bg-story-analysis-accent' },
  { name: 'Progressive', token: 'party-progressive / chart-1', cls: 'bg-party-progressive' },
  { name: 'Libertarian', token: 'party-libertarian / chart-2', cls: 'bg-party-libertarian' },
  { name: 'Technocrat', token: 'party-technocrat / chart-3', cls: 'bg-party-technocrat' },
  { name: 'Moderate', token: 'party-moderate / chart-4', cls: 'bg-party-moderate' },
  { name: 'Conservative', token: 'party-conservative / chart-5', cls: 'bg-party-conservative' },
];

function Swatch({ name, token, cls }: { name: string; token: string; cls: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const m = useMeasure(ref);
  return (
    <div className="border border-divider bg-card">
      <div ref={ref} className={cn('h-12', cls)} />
      <div className="p-2">
        <div className="text-title text-card-foreground">{name}</div>
        <div className="font-mono text-code text-muted-foreground">{token}</div>
        <div className="font-mono text-code text-muted-foreground">{m?.surface ?? ''}</div>
      </div>
    </div>
  );
}

export function ColorSection() {
  return (
    <Section id="color" title="Colour" lead="Roles first, each measured live against the rule: 4.5:1 for text, 3:1 for UI parts.">
      <Block title="Roles" note="Surface with its ink. The ratio is read from the rendered colours, not from the spec.">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ROLE_PAIRS.map((p) => (
            <RoleCard key={p.tokens} pair={p} />
          ))}
        </div>
      </Block>
      <ContrastTable title="Text pairs" pairs={TEXT_PAIRS} note="Body-size text needs 4.5:1. Anything lower is flagged below, whatever DESIGN.md says." />
      <ContrastTable title="UI parts" pairs={UI_PAIRS} note="Borders, dividers, focus and fills need 3:1 against what they sit on." />
      <Block title="Palette" note="Names from DESIGN.md. Hex values are read from the rendered swatch.">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {SWATCHES.map((s) => (
            <Swatch key={s.cls} {...s} />
          ))}
        </div>
      </Block>
    </Section>
  );
}
