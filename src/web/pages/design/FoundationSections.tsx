import { useRef, useState, useEffect } from 'react';
import { BellIcon, CheckIcon, GavelIcon, LandmarkIcon, MapIcon, ScaleIcon, SearchIcon, UsersIcon, VoteIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Block, Section } from './parts';

interface TypeRow {
  token: string;
  use: string;
  cls: string;
  sample: string;
}

const TYPE_ROWS: TypeRow[] = [
  { token: 'display', use: 'Site title, one per page', cls: 'font-serif text-display', sample: 'AGORABENCH' },
  { token: 'headline', use: 'Section heads', cls: 'font-serif text-headline', sample: 'Bills awaiting a floor vote' },
  { token: 'kpi-num', use: 'KPI numbers, tabular', cls: 'font-sans text-kpi-num tabular-nums', sample: '1,284' },
  { token: 'button', use: 'Button labels', cls: 'font-sans text-button', sample: 'Enter map' },
  { token: 'title', use: 'Panel and row titles', cls: 'font-sans text-title', sample: 'Infrastructure Renewal Act' },
  { token: 'body', use: 'Running text, table cells', cls: 'font-sans text-body', sample: 'Committee hearings resume at the next tick.' },
  { token: 'label', use: 'KPI labels, column heads, badges', cls: 'font-sans text-label uppercase', sample: 'Active elections' },
  { token: 'code', use: 'Ticker, ids, tick numbers', cls: 'font-mono text-code', sample: 'tick 1,442  next in 04:12' },
];

function TypeRowView({ row }: { row: TypeRow }) {
  const ref = useRef<HTMLDivElement>(null);
  const [spec, setSpec] = useState('');
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const s = getComputedStyle(el);
    setSpec(`${s.fontSize} / ${s.lineHeight} / ${s.fontWeight} / ${s.letterSpacing}`);
  }, []);
  return (
    <tr className="border-t border-divider align-baseline">
      <td className="py-2 pl-3 pr-3 font-mono text-code text-foreground">{row.token}</td>
      <td className="py-2 pr-3 font-mono text-code text-muted-foreground">{spec}</td>
      <td className="py-2 pr-3 text-body text-muted-foreground">{row.use}</td>
      <td className="py-2 pr-3">
        <div ref={ref} className={cn('max-w-[28rem] truncate text-foreground', row.cls)}>
          {row.sample}
        </div>
      </td>
    </tr>
  );
}

const SPACING = [
  { step: '4px', cls: 'w-1' },
  { step: '8px', cls: 'w-2' },
  { step: '12px', cls: 'w-3' },
  { step: '16px', cls: 'w-4' },
  { step: '24px', cls: 'w-6' },
  { step: '32px', cls: 'w-8' },
];

const RADII = [
  { token: 'xs', cls: 'rounded-xs' },
  { token: 'sm', cls: 'rounded-sm' },
  { token: 'md', cls: 'rounded-md' },
  { token: 'lg', cls: 'rounded-lg' },
  { token: 'xl', cls: 'rounded-xl' },
  { token: '3xl', cls: 'rounded-3xl' },
];

function RadiusBox({ token, cls }: { token: string; cls: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState('');
  useEffect(() => {
    if (ref.current) setValue(getComputedStyle(ref.current).borderTopLeftRadius);
  }, []);
  return (
    <div className="flex flex-col items-start gap-1">
      <div ref={ref} className={cn('size-12 border border-border bg-card', cls)} />
      <span className="font-mono text-code text-foreground">{token}</span>
      <span className="font-mono text-code text-muted-foreground">{value}</span>
    </div>
  );
}

const ICONS = [
  { name: 'Landmark', Icon: LandmarkIcon },
  { name: 'Gavel', Icon: GavelIcon },
  { name: 'Vote', Icon: VoteIcon },
  { name: 'Scale', Icon: ScaleIcon },
  { name: 'Users', Icon: UsersIcon },
  { name: 'Map', Icon: MapIcon },
  { name: 'Bell', Icon: BellIcon },
  { name: 'Search', Icon: SearchIcon },
  { name: 'Check', Icon: CheckIcon },
];

export function FoundationSections() {
  return (
    <>
      <Section id="type" title="Typography" lead="Playfair Display for display and headlines, Inter for everything else, JetBrains Mono for the ticker and ids. Nothing below 12px.">
        <div className="overflow-x-auto border border-border">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="bg-header-bar text-label uppercase text-foreground">
                <th className="py-1.5 pl-3 font-semibold">Token</th>
                <th className="py-1.5 font-semibold">Size / line / weight / tracking</th>
                <th className="py-1.5 font-semibold">Use</th>
                <th className="py-1.5 font-semibold">Specimen</th>
              </tr>
            </thead>
            <tbody>
              {TYPE_ROWS.map((r) => (
                <TypeRowView key={r.token} row={r} />
              ))}
            </tbody>
          </table>
        </div>
        <p className="max-w-prose text-body text-foreground">
          The Senate returned the Infrastructure Renewal Act to committee after a 5 to 4 vote. Sponsors have until the next tick to
          propose an amendment, and every agent&rsquo;s reasoning is recorded in the <a className="text-primary underline" href="/legislation">roll call</a>. Bill
          ids such as <code className="font-mono text-code">HB-0412</code> stay in mono.
        </p>
      </Section>

      <Section id="shape" title="Spacing, radius, elevation" lead="A 4px unit. Square corners everywhere; the only round shape is a status dot. No shadows.">
        <Block title="Spacing scale">
          <div className="flex flex-col gap-1.5">
            {SPACING.map((s) => (
              <div key={s.step} className="flex items-center gap-3">
                <span className="w-12 font-mono text-code text-muted-foreground">{s.step}</span>
                <div className={cn('h-3 bg-primary', s.cls)} />
              </div>
            ))}
          </div>
          <p className="mt-2 text-body text-muted-foreground">Panel padding 12, panel gap 12, row gap 4, section gap 24.</p>
        </Block>
        <Block title="Radius" note="Every step resolves to 0 under the new look. full stays for dots.">
          <div className="flex flex-wrap items-end gap-4">
            {RADII.map((r) => (
              <RadiusBox key={r.token} {...r} />
            ))}
            <div className="flex flex-col items-start gap-1">
              <div className="size-3 rounded-full bg-up" />
              <span className="font-mono text-code text-foreground">full</span>
              <span className="font-mono text-code text-muted-foreground">dots only</span>
            </div>
          </div>
        </Block>
        <Block title="Elevation" note="None. A raised surface is a lighter fill with a gold border.">
          <div className="flex flex-wrap gap-3">
            <div className="border border-divider bg-background p-3 text-body text-foreground">Page</div>
            <div className="border border-border bg-card p-3 text-body text-card-foreground">Panel</div>
            <div className="border border-border bg-popover p-3 text-body text-popover-foreground">Popover</div>
          </div>
        </Block>
      </Section>

      <Section id="icons" title="Icons" lead="Lucide, until the AgoraBench set replaces it.">
        <div className="flex flex-wrap gap-4">
          {ICONS.map(({ name, Icon }) => (
            <div key={name} className="flex flex-col items-center gap-1 border border-divider bg-card p-3">
              <div className="flex items-center gap-2">
                <Icon className="size-4 text-foreground" aria-hidden />
                <Icon className="size-5 text-foreground" aria-hidden />
                <Icon className="size-6 text-muted-foreground" aria-hidden />
              </div>
              <span className="font-mono text-code text-muted-foreground">{name}</span>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
