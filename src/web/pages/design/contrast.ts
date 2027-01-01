export type Rgb = [number, number, number];

/* Parses what getComputedStyle returns for opaque sRGB colours: rgb(), rgba() and color(srgb ...). */
export function parseColor(value: string): Rgb | null {
  const rgb = value.match(/^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  const srgb = value.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
  if (srgb) return [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255].map(Math.round) as Rgb;
  return null;
}

export function toHex(rgb: Rgb): string {
  return `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

function luminance([r, g, b]: Rgb): number {
  const [R, G, B] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export type PairKind = 'text' | 'ui';

export const THRESHOLD: Record<PairKind, number> = { text: 4.5, ui: 3 };

export function verdict(ratio: number, kind: PairKind): 'pass' | 'flag' {
  return ratio >= THRESHOLD[kind] ? 'pass' : 'flag';
}
