export type LawStatusFilter = 'all' | 'in' | 'out';
export type CourtFilter = 'all' | 'upheld' | 'struck_down' | 'deliberating' | 'pending' | 'none';
export type LawSort = 'enacted_desc' | 'enacted_asc' | 'title_asc';

export interface LawsPageQuery {
  page: number;
  limit: number;
  q: string;
  status: LawStatusFilter;
  committee: string | null;
  court: CourtFilter;
  sort: LawSort;
}

export interface LawRow {
  id: string;
  title: string;
  enactedDate: string;
  isActive: boolean;
  committee: string | null;
  sourceBillId: string | null;
  sponsorId: string | null;
  sponsorDisplayName: string | null;
  sponsorAlignment: string | null;
  fiscalKind: string | null;
  fiscalAmount: number | null;
  fiscalTaxDelta: number | null;
  reviewStatus: 'upheld' | 'struck_down' | 'deliberating' | 'pending' | null;
}

export interface LawFacets {
  total: number;
  inForce: number;
  expired: number;
  review: Record<'upheld' | 'struck_down' | 'deliberating' | 'pending' | 'none', number>;
  committee: Record<string, number>;
  fiscal: Record<'tax_change' | 'spend_recurring' | 'spend_once' | 'mandatory' | 'none', number>;
}

export interface LawsPageMeta {
  page: number;
  limit: number;
  total: number;
  facets: LawFacets;
}

const STATUSES: readonly LawStatusFilter[] = ['all', 'in', 'out'];
const COURTS: readonly CourtFilter[] = ['all', 'upheld', 'struck_down', 'deliberating', 'pending', 'none'];
const SORTS: readonly LawSort[] = ['enacted_desc', 'enacted_asc', 'title_asc'];

const DEFAULT_LIMIT = 25;
export const MAX_LIMIT = 100;
const MAX_Q = 100;
const MAX_COMMITTEE = 50;
const MAX_PAGE = 1_000_000;

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

function int(v: unknown, fallback: number): number {
  const ok = typeof v === 'number' || (typeof v === 'string' && v.trim() !== '');
  const n = ok ? Math.trunc(Number(v)) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly unknown[]).includes(v) ? (v as T) : fallback;
}

export function parseLawsPageQuery(raw: Record<string, unknown>): LawsPageQuery {
  const committee = str(raw.committee).trim().slice(0, MAX_COMMITTEE);
  return {
    page: Math.min(MAX_PAGE, Math.max(1, int(raw.page, 1))),
    limit: Math.min(MAX_LIMIT, Math.max(1, int(raw.limit, DEFAULT_LIMIT))),
    q: str(raw.q).trim().slice(0, MAX_Q),
    status: oneOf(raw.status, STATUSES, 'all'),
    committee: committee === '' ? null : committee,
    court: oneOf(raw.court, COURTS, 'all'),
    sort: oneOf(raw.sort, SORTS, 'enacted_desc'),
  };
}
