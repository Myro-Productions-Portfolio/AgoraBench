import { describe, it, expect } from 'vitest';
import {
  DEFAULT_UI_FLAGS,
  normalizeUiFlags,
  parseUiFlagsPatch,
  mergeUiFlags,
} from '@shared/uiFlags';

describe('normalizeUiFlags', () => {
  it('drops unknown ids and values', () => {
    expect(normalizeUiFlags({ pages: { laws: 'new', bogus: 'new', court: 'x' } })).toEqual({
      pages: { laws: 'new' },
    });
  });

  it('returns the default for non-objects', () => {
    expect(normalizeUiFlags(null)).toEqual(DEFAULT_UI_FLAGS);
    expect(normalizeUiFlags('x')).toEqual(DEFAULT_UI_FLAGS);
    expect(normalizeUiFlags({ pages: 3 })).toEqual(DEFAULT_UI_FLAGS);
  });
});

describe('parseUiFlagsPatch', () => {
  it('accepts a valid patch', () => {
    expect(parseUiFlagsPatch({ pages: { laws: 'old' } })).toEqual({
      ok: true,
      patch: { pages: { laws: 'old' } },
    });
  });

  it('rejects bad values, unknown ids and bad shapes', () => {
    expect(parseUiFlagsPatch({ pages: { laws: 'maybe' } }).ok).toBe(false);
    expect(parseUiFlagsPatch({ pages: { bogus: 'new' } }).ok).toBe(false);
    expect(parseUiFlagsPatch(null).ok).toBe(false);
    expect(parseUiFlagsPatch({ pages: [] }).ok).toBe(false);
  });
});

describe('mergeUiFlags', () => {
  it('keeps both sides and lets the patch win', () => {
    expect(mergeUiFlags({ pages: { laws: 'new' } }, { pages: { 'not-found': 'new' } })).toEqual({
      pages: { laws: 'new', 'not-found': 'new' },
    });
    expect(mergeUiFlags({ pages: { laws: 'new' } }, { pages: { laws: 'old' } })).toEqual({
      pages: { laws: 'old' },
    });
  });
});
