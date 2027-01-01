import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Example, Section } from './parts';
import { KpiCard } from './RecipeSection';

function Pair({ do: good, dont, doCaption, dontCaption }: { do: React.ReactNode; dont: React.ReactNode; doCaption: string; dontCaption: string }) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <Example title="Do" tone="do" caption={doCaption}>
        {good}
      </Example>
      <Example title="Don't" tone="dont" caption={dontCaption}>
        {dont}
      </Example>
    </div>
  );
}

function Row({ name, value, dir, drift }: { name: string; value: string; dir: string; drift?: boolean }) {
  return (
    <div className="flex w-full items-center gap-2 text-body text-foreground">
      <span className={cn('min-w-0 flex-1 truncate', drift && 'flex-none')}>{name}</span>
      {drift ? (
        <span className="tabular-nums">
          <span className={dir === 'up' ? 'text-up' : 'text-down'}>{dir === 'up' ? '▲' : '▼'}</span> {value}
        </span>
      ) : (
        <>
          <span className={cn('w-[18px] text-center text-lg leading-none', dir === 'up' ? 'text-up' : 'text-down')}>
            {dir === 'up' ? '▲' : '▼'}
          </span>
          <span className="w-[3ch] text-right tabular-nums">{value}</span>
        </>
      )}
    </div>
  );
}

export function DoDontSection() {
  return (
    <Section id="rules" title="Do and don't" lead="The DESIGN.md rules that are easiest to break.">
      <Pair
        doCaption="Size KPI cards to the longest label."
        dontCaption="Never stretch KPI cards to fill the row."
        do={
          <>
            <KpiCard label="Active elections" value="2" />
            <KpiCard label="Laws enacted" value="41" />
          </>
        }
        dont={
          <div className="flex w-full gap-3">
            <KpiCard label="Active elections" value="2" className="w-auto flex-1" />
            <KpiCard label="Laws enacted" value="41" className="w-auto flex-1" />
          </div>
        }
      />
      <Pair
        doCaption="Keep arrows in a fixed column."
        dontCaption="Don't let arrows drift with the number width."
        do={
          <div className="flex w-full flex-col">
            <Row name="Speaker Halloran" value="112" dir="up" />
            <Row name="Senator Okafor" value="3" dir="down" />
          </div>
        }
        dont={
          <div className="flex w-full flex-col">
            <Row name="Speaker Halloran" value="112" dir="up" drift />
            <Row name="Senator Okafor" value="3" dir="down" drift />
          </div>
        }
      />
      <Pair
        doCaption="One solid gold action per group."
        dontCaption="Two competing primary actions."
        do={
          <>
            <Button>Enter map</Button>
            <Button variant="outline">Open archive</Button>
          </>
        }
        dont={
          <>
            <Button>Enter map</Button>
            <Button>Open archive</Button>
          </>
        }
      />
      <Pair
        doCaption="Pair colour with a name or an icon."
        dontCaption="Colour alone is not a label."
        do={
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-body text-foreground">
            <li className="flex items-center gap-2"><span className="size-2 rounded-full bg-party-progressive" aria-hidden />Progressive</li>
            <li className="flex items-center gap-2"><span className="size-2 rounded-full bg-party-libertarian" aria-hidden />Libertarian</li>
          </ul>
        }
        dont={
          <div className="flex gap-2" aria-hidden>
            <span className="size-3 rounded-full bg-party-progressive" />
            <span className="size-3 rounded-full bg-party-libertarian" />
          </div>
        }
      />
    </Section>
  );
}
