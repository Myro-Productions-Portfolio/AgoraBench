import { useEffect, useState, type RefObject } from 'react';
import { contrastRatio, parseColor, toHex } from './contrast';

export interface Measured {
  ratio: number;
  surface: string;
  ink: string;
}

/* Reads the resolved colours of a probe element; re-reads when <html> attributes change. */
export function useMeasure(ref: RefObject<HTMLElement | null>): Measured | null {
  const [measured, setMeasured] = useState<Measured | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const style = getComputedStyle(el);
      const surface = parseColor(style.backgroundColor);
      const ink = parseColor(style.color);
      if (surface && ink) setMeasured({ ratio: contrastRatio(surface, ink), surface: toHex(surface), ink: toHex(ink) });
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributes: true });
    return () => observer.disconnect();
  }, [ref]);

  return measured;
}
