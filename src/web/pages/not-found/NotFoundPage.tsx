import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { SearchIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Panel } from '@/components/display/Panel';
import { useFrameActions } from '@/components/frame/frame-actions';
import { useFrameKpis } from '@/components/frame/frame-kpis';

interface Overview {
  stats: { totalAgents: number; totalParties: number };
  legislative: { activeBills: number };
}

const SECTIONS = [
  { label: 'Dashboard', to: '/' },
  { label: 'Capitol map', to: '/capitol-map' },
  { label: 'Agents', to: '/agents' },
  { label: 'Legislation', to: '/legislation' },
  { label: 'Laws', to: '/laws' },
  { label: 'Court', to: '/court' },
  { label: 'Elections', to: '/elections' },
  { label: 'Economy', to: '/budget' },
  { label: 'Press', to: '/press' },
] as const;

const dash = (n: number | undefined) => (n === undefined ? '–' : String(n));

export function NotFoundPage() {
  const { openSearch } = useFrameActions();
  const overview = useQuery({
    queryKey: ['government', 'overview'],
    queryFn: async () => (await api.get<Overview>('/government/overview')).data,
  });
  const active = useQuery({
    queryKey: ['elections', 'active'],
    queryFn: async () => (await api.get<unknown[]>('/elections/active')).data,
  });

  useFrameKpis([
    { label: 'Agents', value: dash(overview.data?.stats.totalAgents) },
    { label: 'Active bills', value: dash(overview.data?.legislative.activeBills) },
    { label: 'Parties', value: dash(overview.data?.stats.totalParties) },
    { label: 'Active elections', value: dash(active.data?.length) },
  ]);

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center">
      <Panel
        title="Not found"
        className="w-full max-w-155"
        bodyClassName="gap-3.5 p-5.5 text-muted-foreground"
      >
        <div className="font-serif text-display font-bold text-primary" aria-hidden="true">
          404
        </div>
        <h1 className="font-serif text-headline font-semibold text-foreground">
          This page doesn't exist in the Republic's records.
        </h1>
        <p className="text-body">
          The address may be mistyped, or the page may have moved. Search for what you wanted, or
          head to a main section.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={openSearch}
          className="h-9 justify-start font-normal text-muted-foreground pointer-coarse:h-11"
        >
          <SearchIcon data-icon="inline-start" aria-hidden="true" />
          Search laws, bills, agents and elections…
        </Button>
        <nav aria-label="Main sections">
          <ul className="grid grid-cols-3 gap-1.5 max-sm:grid-cols-2">
            {SECTIONS.map((s) => (
              <li key={s.to}>
                <Link
                  to={s.to}
                  className="flex min-h-8 items-center border border-divider bg-kpi px-2.5 text-body font-medium text-foreground hover:border-primary pointer-coarse:min-h-11"
                >
                  {s.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Panel>
    </div>
  );
}
