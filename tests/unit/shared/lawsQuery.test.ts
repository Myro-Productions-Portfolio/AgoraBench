import { describe, it, expect } from 'vitest';
import { parseLawsPageQuery } from '@shared/lawsQuery';

describe('parseLawsPageQuery', () => {
  it('applies defaults to an empty query', () => {
    expect(parseLawsPageQuery({})).toEqual({
      page: 1,
      limit: 25,
      q: '',
      status: 'all',
      committee: null,
      court: 'all',
      sort: 'enacted_desc',
    });
  });

  it('clamps and falls back on bad input', () => {
    const q = parseLawsPageQuery({ page: '0', limit: '500', q: ' a%_ ', status: 'x', sort: 'y' });
    expect(q.page).toBe(1);
    expect(q.limit).toBe(100);
    expect(q.q).toBe('a%_');
    expect(q.status).toBe('all');
    expect(q.sort).toBe('enacted_desc');
  });

  it('handles NaN and low limits', () => {
    expect(parseLawsPageQuery({ page: 'abc', limit: 'abc' })).toMatchObject({ page: 1, limit: 25 });
    expect(parseLawsPageQuery({ limit: '0' }).limit).toBe(1);
    expect(parseLawsPageQuery({ page: '3' }).page).toBe(3);
  });

  it('caps page at 1,000,000', () => {
    expect(parseLawsPageQuery({ page: '1e15' }).page).toBe(1_000_000);
    expect(parseLawsPageQuery({ page: '99999999999' }).page).toBe(1_000_000);
  });

  it('caps q at 100 and committee at 50, empty committee is null', () => {
    expect(parseLawsPageQuery({ q: 'x'.repeat(300) }).q).toHaveLength(100);
    expect(parseLawsPageQuery({ committee: 'c'.repeat(80) }).committee).toHaveLength(50);
    expect(parseLawsPageQuery({ committee: '' }).committee).toBeNull();
    expect(parseLawsPageQuery({ committee: 'Finance' }).committee).toBe('Finance');
  });

  it('accepts valid enums', () => {
    expect(parseLawsPageQuery({ status: 'in', court: 'struck_down', sort: 'title_asc' })).toMatchObject({
      status: 'in',
      court: 'struck_down',
      sort: 'title_asc',
    });
  });

  it('ignores non-string values', () => {
    expect(parseLawsPageQuery({ q: ['a', 'b'], page: { x: 1 } })).toMatchObject({ q: '', page: 1 });
  });
});
