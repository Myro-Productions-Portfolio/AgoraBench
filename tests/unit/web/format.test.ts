import { describe, it, expect } from 'vitest';
import { relTime, money, fiscalEffect } from '@/lib/format';

const base = { fiscalKind: null, fiscalAmount: null, fiscalTaxDelta: null };

describe('relTime', () => {
  const now = Date.parse('2026-12-17T12:00:00Z');
  const ago = (ms: number) => new Date(now - ms).toISOString();
  it('formats each band', () => {
    expect(relTime(ago(20_000), now)).toBe('just now');
    expect(relTime(ago(5 * 60_000), now)).toBe('5 min ago');
    expect(relTime(ago(2 * 3_600_000), now)).toBe('2h ago');
    expect(relTime(ago(5 * 86_400_000), now)).toBe('5d ago');
  });
  it('treats future timestamps as just now', () => {
    expect(relTime(ago(-60_000), now)).toBe('just now');
  });
});

describe('money', () => {
  it('abbreviates', () => {
    expect(money(2.1e9)).toBe('$2.1B');
    expect(money(3.5e6)).toBe('$3.5M');
    expect(money(1234)).toBe('$1,234');
    expect(money(2e6)).toBe('$2M');
  });
});

describe('fiscalEffect', () => {
  it('matches the wireframe', () => {
    expect(fiscalEffect(base)).toBe('None');
    expect(fiscalEffect({ ...base, fiscalKind: 'tax_change', fiscalTaxDelta: -1.5 })).toBe('Tax −1.5 pts');
    expect(fiscalEffect({ ...base, fiscalKind: 'tax_change', fiscalTaxDelta: 1.5 })).toBe('Tax +1.5 pts');
    expect(fiscalEffect({ ...base, fiscalKind: 'spend_once', fiscalAmount: 2.1e9 })).toBe('$2.1B once');
    expect(fiscalEffect({ ...base, fiscalKind: 'spend_recurring', fiscalAmount: 3.5e6 })).toBe('$3.5M recurring');
    expect(fiscalEffect({ ...base, fiscalKind: 'mandatory', fiscalAmount: 1234 })).toBe('$1,234 mandatory');
    expect(fiscalEffect({ ...base, fiscalKind: 'mandatory' })).toBe('mandatory');
  });
});
