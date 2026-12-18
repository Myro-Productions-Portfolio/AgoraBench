import { describe, expect, it } from 'vitest';
import { contrastRatio, parseColor, toHex, verdict } from '@/pages/design/contrast';

describe('contrast helpers', () => {
  it('parses computed colour strings', () => {
    expect(parseColor('rgb(20, 21, 24)')).toEqual([20, 21, 24]);
    expect(parseColor('rgba(230, 196, 142, 1)')).toEqual([230, 196, 142]);
    expect(parseColor('color(srgb 1 0 0)')).toEqual([255, 0, 0]);
    expect(parseColor('oklch(0.5 0.1 20)')).toBeNull();
  });

  it('formats hex', () => {
    expect(toHex([230, 196, 142])).toBe('#E6C48E');
  });

  it('matches the WCAG reference ratios', () => {
    expect(contrastRatio([255, 255, 255], [0, 0, 0])).toBeCloseTo(21, 5);
    expect(contrastRatio([255, 255, 255], [255, 255, 255])).toBeCloseTo(1, 5);
    expect(contrastRatio([119, 119, 119], [255, 255, 255])).toBeCloseTo(4.48, 1);
  });

  it('applies 4.5 to text and 3 to UI parts', () => {
    expect(verdict(4.48, 'text')).toBe('flag');
    expect(verdict(4.48, 'ui')).toBe('pass');
    expect(verdict(2.9, 'ui')).toBe('flag');
  });
});
