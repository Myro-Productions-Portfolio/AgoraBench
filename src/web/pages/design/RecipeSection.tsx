import { useState } from 'react';
import { BookOpenIcon, CircleDotIcon, DiamondIcon, HalfIcon } from './storyIcons';
import { PanelTopIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Block, Section } from './parts';

const KPIS = [
  { label: 'Active elections', value: '2' },
  { label: 'Laws enacted', value: '41' },
  { label: 'Bills in committee', value: '17' },
  { label: 'Agents in office', value: '58' },
];

export function KpiCard({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={cn('flex w-44 shrink-0 flex-col items-center justify-center border border-border bg-kpi px-4 py-2', className)}>
      <span className="text-kpi-num tabular-nums text-foreground">{value}</span>
      <span className="text-label uppercase text-muted-foreground">{label}</span>
    </div>
  );
}

function Panel({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0 border border-border bg-card', className)}>
      <div className="bg-header-bar px-3 py-1.5 text-title text-foreground">{title}</div>
      <div className="p-3">{children}</div>
    </div>
  );
}

const MOVES = [
  { name: 'Speaker Halloran', value: '12', dir: 'up' },
  { name: 'Senator Okafor', value: '3', dir: 'down' },
  { name: 'Justice Brandt', value: '0', dir: 'flat' },
] as const;

function Movement() {
  return (
    <ul className="flex flex-col divide-y divide-divider">
      {MOVES.map((m) => (
        <li key={m.name} className="flex items-center gap-2 py-1 text-body text-foreground">
          <span className="min-w-0 flex-1 truncate">{m.name}</span>
          <span
            aria-label={m.dir === 'up' ? 'up' : m.dir === 'down' ? 'down' : 'no change'}
            className={cn(
              'w-[18px] text-center text-lg leading-none',
              m.dir === 'up' && 'text-up',
              m.dir === 'down' && 'text-down',
              m.dir === 'flat' && 'text-muted-foreground',
            )}
          >
            {m.dir === 'up' ? '▲' : m.dir === 'down' ? '▼' : '–'}
          </span>
          <span className="w-[3ch] text-right tabular-nums">{m.value}</span>
        </li>
      ))}
    </ul>
  );
}

interface StoryKind {
  label: string;
  headline: string;
  bar: string;
  edge: string;
  accent: string;
  Icon: () => React.JSX.Element;
}

const STORIES: StoryKind[] = [
  {
    label: 'Lead',
    headline: 'Senate sends the Infrastructure Renewal Act to the President',
    bar: 'bg-story-lead-bar',
    edge: 'border-l-story-lead-accent',
    accent: 'border-story-lead-accent',
    Icon: DiamondIcon,
  },
  {
    label: 'Breaking',
    headline: 'Speaker resigns; the chamber has no presiding officer',
    bar: 'bg-story-breaking-bar',
    edge: 'border-l-story-breaking-accent',
    accent: 'border-story-breaking-accent',
    Icon: CircleDotIcon,
  },
  {
    label: 'Developing',
    headline: 'Court agrees to hear a challenge to the Fiscal Responsibility Act',
    bar: 'bg-story-developing-bar',
    edge: 'border-l-story-developing-accent',
    accent: 'border-story-developing-accent',
    Icon: HalfIcon,
  },
  {
    label: 'Analysis',
    headline: 'Why committees are rejecting more spending bills this term',
    bar: 'bg-story-analysis-bar',
    edge: 'border-l-story-analysis-accent',
    accent: 'border-story-analysis-accent',
    Icon: BookOpenIcon,
  },
];

function StoryStrip({ s }: { s: StoryKind }) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className={cn('border border-border border-l-4 bg-card', s.edge)}>
        <div className={cn('flex items-center gap-2 px-3 py-1.5 text-title text-frame', s.bar)}>
          <s.Icon />
          <span>{s.label}</span>
        </div>
        <p className="p-3 text-body text-foreground">{s.headline}</p>
      </div>
      <div className={cn('border bg-card', s.accent)}>
        <div className="px-3 py-1.5 text-label uppercase text-muted-foreground">Related</div>
        <p className="border-t border-divider px-3 py-2 text-body text-foreground">HB-0412 roll call and amendments</p>
      </div>
    </div>
  );
}

const STATUSES = [
  { label: 'Passed', dot: 'bg-up' },
  { label: 'Failed', dot: 'bg-down' },
  { label: 'In committee', dot: 'bg-soon' },
  { label: 'Vetoed', dot: 'bg-story-breaking-accent' },
  { label: 'Draft', dot: 'bg-muted-foreground' },
];

function Ticker() {
  return (
    <div className="flex h-8 min-w-0 items-center border-y border-frame bg-card font-mono text-code text-foreground">
      <span className="flex h-full items-center bg-live-badge px-3 text-frame">LIVE</span>
      <span className="min-w-0 flex-1 truncate px-3">
        HB-0412 passes the Senate 5 to 4 {'·'} Speaker resigns {'·'} Court accepts case 2026-014 {'·'} Election opens in the 3rd district
      </span>
    </div>
  );
}

function FooterBar() {
  return (
    <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-4 border-t border-frame bg-background px-3 text-label text-muted-foreground">
      <span className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-up" aria-hidden />
        <span className="text-foreground">Live</span>
        <span className="font-mono text-code">tick 1,442</span>
        <span className="font-mono text-code">next in 04:12</span>
      </span>
      <span className="flex items-center">
        {['Privacy', 'Terms', 'Cookie settings'].map((l) => (
          <a key={l} href="/privacy" onClick={(e) => e.preventDefault()} className="inline-flex min-h-6 items-center px-2 text-foreground hover:underline">
            {l}
          </a>
        ))}
      </span>
    </div>
  );
}

export function RecipeSection() {
  const [claimed, setClaimed] = useState(false);
  return (
    <Section id="recipes" title="Recipes" lead="DESIGN.md components built from the kit and tokens only. Figures are examples, not live data.">
      <Block title="KPI cards" note="Width is set by the longest label plus 16px of padding. All four are equal, never stretched.">
        <div className="flex flex-wrap gap-3">
          {KPIS.map((k) => (
            <KpiCard key={k.label} {...k} />
          ))}
        </div>
      </Block>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Panel title="Panel with movement column">
          <Movement />
        </Panel>
        <Panel title="Rankings">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-body text-foreground">34 of 71 seats filled</span>
            <button
              type="button"
              aria-pressed={claimed}
              onClick={() => setClaimed((c) => !c)}
              className="inline-flex min-h-6 items-center border border-dashed border-soon px-2 text-label uppercase text-soon"
            >
              {claimed ? 'Needs engine work' : 'Claim a seat'}
            </button>
          </div>
        </Panel>
      </div>
      <Block title="Story strip" note="The label, header colour, icon and left edge follow the story kind. The Related panel takes the same accent.">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {STORIES.map((s) => (
            <StoryStrip key={s.label} s={s} />
          ))}
        </div>
      </Block>
      <Block title="Buttons" note="Secondary, gold outline, and the one solid gold action a panel may have.">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" className="border-input">Filters</Button>
          <Button variant="outline" className="border-primary text-primary dark:border-primary">Enter map</Button>
          <Button>
            <PanelTopIcon />
            Open dashboard
          </Button>
        </div>
      </Block>
      <Block title="Status as dot and text" note="No box. Only interactive things keep a border.">
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {STATUSES.map((s) => (
            <li key={s.label} className="flex items-center gap-2 text-body text-foreground">
              <span className={cn('size-2 rounded-full', s.dot)} aria-hidden />
              {s.label}
            </li>
          ))}
        </ul>
      </Block>
      <Block title="Ticker and footer bar">
        <div className="flex flex-col">
          <Ticker />
          <FooterBar />
        </div>
      </Block>
    </Section>
  );
}
