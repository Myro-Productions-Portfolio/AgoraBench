import { useLayoutEffect, useState } from 'react';

/**
 * Rows that fit the element's height, never fewer than `min`.
 * Returns 0 until the first measurement so callers can hold their fetch.
 * `reserved` is height inside the element that rows cannot use (header, scrollbar).
 * Pass the element from a callback ref so a remounted wrapper is observed again.
 */
export function useFitRows(el: HTMLElement | null, rowHeight: number, min = 3, reserved = 0): number {
  const [rows, setRows] = useState(0);

  useLayoutEffect(() => {
    if (!el) return;
    const measure = () => {
      if (!el.isConnected) return;
      setRows(Math.max(min, Math.floor((el.clientHeight - reserved) / rowHeight)));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el, rowHeight, min, reserved]);

  return rows;
}
