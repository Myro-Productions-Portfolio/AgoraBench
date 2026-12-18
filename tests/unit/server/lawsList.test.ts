// @vitest-environment node
import { describe, it, expect, afterAll, beforeEach, vi } from 'vitest';
import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import { getTableColumns } from 'drizzle-orm';
import { laws } from '@db/schema/index';
import { parseLawsPageQuery } from '@shared/lawsQuery';

vi.mock('@clerk/express', () => ({
  getAuth: () => ({ userId: null }),
  clerkClient: { users: { getUser: vi.fn() } },
}));

let selectResults: unknown[][] = [];
let executeResults: unknown[] = [];
const selectCalls: { fields?: Record<string, unknown>; joins: string[]; where?: unknown; orderBy?: unknown[]; limit?: number; offset?: number }[] = [];

vi.mock('@db/connection', () => {
  const makeChain = (rows: unknown[], rec: (typeof selectCalls)[number]) => {
    const chain: Record<string, unknown> = {};
    chain.from = vi.fn(() => chain);
    for (const m of ['leftJoin', 'innerJoin']) chain[m] = vi.fn(() => (rec.joins.push(m), chain));
    chain.where = vi.fn((w: unknown) => ((rec.where = w), chain));
    chain.orderBy = vi.fn((...o: unknown[]) => ((rec.orderBy = o), chain));
    chain.limit = vi.fn((n: number) => ((rec.limit = n), chain));
    chain.offset = vi.fn((n: number) => ((rec.offset = n), chain));
    chain.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
      Promise.resolve(rows).then(resolve, reject);
    return chain;
  };
  return {
    db: {
      select: vi.fn((fields?: Record<string, unknown>) => {
        const rec: (typeof selectCalls)[number] = { fields, joins: [] };
        selectCalls.push(rec);
        return makeChain(selectResults.shift() ?? [], rec);
      }),
      execute: vi.fn(async () => executeResults.shift() ?? []),
    },
  };
});

import router, { buildLawsListQuery, lawFacets } from '@modules/legislation/server/routes/legislation';

const dialect = new PgDialect();
function render(s: SQL | undefined) {
  if (!s) return { sql: '', params: [] as unknown[] };
  const r = dialect.sqlToQuery(s);
  return { sql: r.sql, params: r.params };
}

const base = parseLawsPageQuery({ page: '1' });
const q = (raw: Record<string, unknown>) => buildLawsListQuery(parseLawsPageQuery({ page: '1', ...raw }));

describe('buildLawsListQuery', () => {
  it('null query has no filter, newest first with id tiebreak, no paging', () => {
    const b = buildLawsListQuery(null);
    expect(b.where).toBeUndefined();
    expect(b.limit).toBeNull();
    expect(b.offset).toBe(0);
    const o = b.orderBy.map((s) => render(s).sql).join(' | ');
    expect(o).toMatch(/"enacted_date" desc.*\| "laws"."id"/);
  });

  it('default page query has no where and offsets by page', () => {
    const b = buildLawsListQuery({ ...base, page: 3, limit: 10 });
    expect(b.where).toBeUndefined();
    expect(b.limit).toBe(10);
    expect(b.offset).toBe(20);
  });

  it('status maps to is_active', () => {
    expect(render(q({ status: 'in' }).where)).toMatchObject({ params: [true] });
    expect(render(q({ status: 'in' }).where).sql).toContain('"is_active"');
    expect(render(q({ status: 'out' }).where).params).toEqual([false]);
  });

  it('committee maps to a bound param', () => {
    const r = render(q({ committee: 'Finance' }).where);
    expect(r.sql).toContain('"committee"');
    expect(r.params).toEqual(['Finance']);
  });

  it('court filters map to the review expression; none is a null test', () => {
    const struck = render(q({ court: 'struck_down' }).where);
    expect(struck.params).toContain('struck_down');
    const none = render(q({ court: 'none' }).where);
    expect(none.sql).toMatch(/is null/i);
    expect(none.params).not.toContain('none');
    expect(render(q({ court: 'all' }).where).sql).toBe('');
  });

  it('q is LIKE-escaped, bound as a param, searches title and sponsor', () => {
    const r = render(q({ q: '50%_off\\' }).where);
    expect(r.sql).toMatch(/ilike/i);
    expect(r.sql).toContain('"display_name"');
    expect(r.sql).toContain('"title"');
    expect(r.params).toEqual(['%50\\%\\_off\\\\%', '%50\\%\\_off\\\\%']);
  });

  it('a 300 char q is capped at 100 by the parser before it gets here', () => {
    const r = render(q({ q: 'x'.repeat(300) }).where);
    expect(String(r.params[0])).toHaveLength(102);
  });

  it('sort is whitelisted, unknown falls back to newest first', () => {
    const o = (sort: string) => q({ sort }).orderBy.map((s) => render(s).sql).join(' | ');
    expect(o('title_asc')).toMatch(/"title" asc/);
    expect(o('enacted_asc')).toMatch(/"enacted_date" asc/);
    expect(o('enacted_desc; drop table laws')).toMatch(/"enacted_date" desc/);
  });

  it('combines filters with and', () => {
    const r = render(q({ status: 'in', committee: 'Finance', court: 'upheld' }).where);
    expect(r.params).toEqual([true, 'Finance', 'upheld']);
    expect(r.sql.match(/ and /gi)?.length).toBeGreaterThanOrEqual(2);
  });
});

describe('lawFacets', () => {
  it('shapes counts from the aggregate rows (strings from postgres-js become numbers)', async () => {
    executeResults = [
      [{ total: '10', in_force: '7', expired: '3', upheld: '2', struck_down: '1', deliberating: '0', pending: '1', fiscal_tax_change: '2', fiscal_spend_recurring: '1', fiscal_spend_once: '1', fiscal_mandatory: '0' }],
      [{ committee: 'Finance', n: '6' }, { committee: null, n: '4' }],
    ];
    const f = await lawFacets();
    expect(f.total).toBe(10);
    expect(f.inForce).toBe(7);
    expect(f.expired).toBe(3);
    expect(f.review).toEqual({ upheld: 2, struck_down: 1, deliberating: 0, pending: 1, none: 6 });
    expect(f.committee).toEqual({ Finance: 6, none: 4 });
    expect(f.fiscal).toEqual({ tax_change: 2, spend_recurring: 1, spend_once: 1, mandatory: 0, none: 6 });
  });
});

let server: Server;
let baseUrl: string;

async function start() {
  const app = express();
  app.use(router);
  server = app.listen(0);
  await new Promise<void>((r) => server.once('listening', () => r()));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const facetRows = () => [
  [{ total: '7', in_force: '5', expired: '2', upheld: '1', struck_down: '0', deliberating: '0', pending: '0', fiscal_tax_change: '0', fiscal_spend_recurring: '0', fiscal_spend_once: '0', fiscal_mandatory: '0' }],
  [{ committee: 'Finance', n: '7' }],
];

const lawFixture = (over: Record<string, unknown> = {}) => ({
  id: 'l1', billId: 'b1', title: 'T', text: 'body', enactedDate: new Date('2026-01-01T00:00:00Z'), isActive: true,
  amendmentHistory: '[]', fiscalKind: null, fiscalAmount: null, fiscalTaxDelta: null, fiscalProgramName: null,
  sunsetTicks: null, programActive: null, enactedTick: null, lastRenewedTick: null,
  committee: null, sourceBillId: null, sponsorId: null, sponsorDisplayName: null, sponsorAvatarConfig: null,
  sponsorAlignment: null, reviewStatus: null, reviewId: null, courtCaseId: null, ...over,
});

describe('GET /laws', () => {
  beforeEach(async () => {
    selectResults = [];
    executeResults = [];
    selectCalls.length = 0;
    if (!server) await start();
  });
  afterAll(() => server?.close());

  it('without page: bare array, today key set including text, null bill/sponsor law kept', async () => {
    selectResults = [[lawFixture(), lawFixture({ id: 'l2', committee: 'Finance', sourceBillId: 'b2', reviewStatus: 'upheld' })]];
    const res = await fetch(`${baseUrl}/laws`);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.meta).toBeUndefined();
    expect(Object.keys(selectCalls[0].fields!)).toEqual([
      ...Object.keys(getTableColumns(laws)),
      'committee', 'sourceBillId', 'sponsorId', 'sponsorDisplayName', 'sponsorAvatarConfig',
      'sponsorAlignment', 'reviewStatus', 'reviewId', 'courtCaseId',
    ]);
    expect(selectCalls[0].joins).toEqual(['leftJoin', 'leftJoin', 'leftJoin', 'leftJoin']);
    expect(body.data[0].text).toBe('body');
    expect(body.data[0].sponsorDisplayName).toBeNull();
    expect(selectCalls).toHaveLength(1);
    expect(selectCalls[0].limit).toBeUndefined();
  });

  it('with page: rows without text/amendmentHistory/total, meta with facets', async () => {
    const f = lawFixture();
    const pageRow = {
      id: f.id, title: f.title, enactedDate: f.enactedDate, isActive: f.isActive, committee: f.committee,
      sourceBillId: f.sourceBillId, sponsorId: f.sponsorId, sponsorDisplayName: f.sponsorDisplayName,
      sponsorAlignment: f.sponsorAlignment, fiscalKind: f.fiscalKind, fiscalAmount: f.fiscalAmount,
      fiscalTaxDelta: f.fiscalTaxDelta, reviewStatus: f.reviewStatus,
    };
    selectResults = [[{ ...pageRow, total: 7 }]];
    executeResults = facetRows();
    const res = await fetch(`${baseUrl}/laws?page=1&limit=1`);
    const body = await res.json();
    expect(body.data).toHaveLength(1);
    for (const k of ['text', 'amendmentHistory', 'total']) expect(body.data[0]).not.toHaveProperty(k);
    expect(Object.keys(body.data[0]).sort()).toEqual(
      ['id', 'title', 'enactedDate', 'isActive', 'committee', 'sourceBillId', 'sponsorId', 'sponsorDisplayName', 'sponsorAlignment', 'fiscalKind', 'fiscalAmount', 'fiscalTaxDelta', 'reviewStatus'].sort(),
    );
    expect(body.meta).toMatchObject({ page: 1, limit: 1, total: 7 });
    expect(body.meta.facets.total).toBe(7);
    expect(Object.keys(selectCalls[0].fields!).sort()).toEqual(
      ['id', 'title', 'enactedDate', 'isActive', 'committee', 'sourceBillId', 'sponsorId', 'sponsorDisplayName', 'sponsorAlignment', 'fiscalKind', 'fiscalAmount', 'fiscalTaxDelta', 'reviewStatus', 'total'].sort(),
    );
    for (const k of ['text', 'amendmentHistory']) expect(selectCalls[0].fields).not.toHaveProperty(k);
    expect(selectCalls[0].joins).toEqual(['leftJoin', 'leftJoin', 'leftJoin', 'leftJoin']);
    expect(selectCalls[0].limit).toBe(1);
    expect(selectCalls[0].offset).toBe(0);
  });

  it('page past the end: empty data, real filtered total, facets', async () => {
    selectResults = [[], [{ n: 3 }]];
    executeResults = facetRows();
    const res = await fetch(`${baseUrl}/laws?page=999&q=tax`);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.data).toEqual([]);
    expect(body.meta.total).toBe(3);
    expect(body.meta.page).toBe(999);
    expect(body.meta.facets.total).toBe(7);
  });

  it('page 1 with no matches: total 0 without a second count query', async () => {
    selectResults = [[]];
    executeResults = facetRows();
    const body = await (await fetch(`${baseUrl}/laws?page=1&q=zzz`)).json();
    expect(body.data).toEqual([]);
    expect(body.meta.total).toBe(0);
    expect(selectCalls).toHaveLength(1);
  });

  it('hostile q does not 500', async () => {
    selectResults = [[]];
    executeResults = facetRows();
    const res = await fetch(`${baseUrl}/laws?page=1&q=${encodeURIComponent('%_\\' + 'a'.repeat(300))}`);
    expect(res.status).toBe(200);
  });
});
