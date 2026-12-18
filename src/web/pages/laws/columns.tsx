import { Link } from 'react-router-dom';
import type { LawRow } from '@shared/lawsQuery';
import { createColumnHelper } from '@tanstack/react-table';
import { AgentName } from '@/components/display/AgentName';
import { StatusBadge } from '@/components/display/StatusBadge';
import { dataTableFeatures } from '@/components/data/DataTable';
import { fiscalEffect, relTime } from '@/lib/format';
import { lawStatus, reviewBadge } from '@/lib/status';

const col = createColumnHelper<typeof dataTableFeatures, LawRow>();

export const lawColumnWidths: Record<string, number> = {
  title: 380,
  enacted: 110,
  committee: 120,
  sponsor: 250,
  fiscal: 140,
  court: 140,
  status: 110,
};

export const lawColumns = col.columns([
  col.accessor('title', {
    id: 'title',
    header: 'Law',
    enableSorting: true,
    sortDescFirst: false,
    cell: ({ row }) => {
      const l = row.original;
      return (
        <div className="min-w-0">
          <Link to={`/laws/${l.id}`} title={l.title} className="block truncate font-medium text-foreground hover:underline">
            {l.title}
          </Link>
          <span className="block truncate text-label text-muted-foreground">
            {l.sourceBillId ? 'from bill' : 'legacy law'} · {l.committee ?? 'no committee'}
          </span>
        </div>
      );
    },
  }),
  col.accessor('enactedDate', {
    id: 'enacted',
    header: 'Enacted',
    enableSorting: true,
    sortDescFirst: true,
    cell: ({ getValue }) => <span className="whitespace-nowrap">{relTime(getValue())}</span>,
  }),
  col.display({
    id: 'committee',
    header: 'Committee',
    enableSorting: false,
    cell: ({ row }) => <span className="block truncate">{row.original.committee ?? '–'}</span>,
  }),
  col.display({
    id: 'sponsor',
    header: 'Sponsor',
    enableSorting: false,
    cell: ({ row }) => <AgentName name={row.original.sponsorDisplayName} alignment={row.original.sponsorAlignment} />,
  }),
  col.display({
    id: 'fiscal',
    header: 'Fiscal effect',
    enableSorting: false,
    cell: ({ row }) => {
      const text = fiscalEffect(row.original);
      return <span className={text === 'None' ? 'text-muted-foreground' : undefined}>{text}</span>;
    },
  }),
  col.display({
    id: 'court',
    header: 'Court',
    enableSorting: false,
    cell: ({ row }) => {
      const r = reviewBadge(row.original.reviewStatus);
      return r ? <StatusBadge tone={r.tone}>{r.label}</StatusBadge> : <span className="text-muted-foreground">–</span>;
    },
  }),
  col.display({
    id: 'status',
    header: 'Status',
    enableSorting: false,
    cell: ({ row }) => {
      const s = lawStatus(row.original);
      return <StatusBadge tone={s.tone}>{s.label}</StatusBadge>;
    },
  }),
]);
