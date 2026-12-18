import { useLayoutEffect, useState, type RefObject } from 'react';

/**
 * Rows that fit the element's height, never fewer than `min`.
 * Returns 0 until the first measurement so callers can hold their fetch.
 * `reserved` is height inside the element that rows cannot use (header, scrollbar).
 */
export function useFitRows(ref: RefObject<HTMLElement | null>, rowHeight: number, min = 3, reserved = 0): number {
  const [rows, setRows] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setRows(Math.max(min, Math.floor((el.clientHeight - reserved) / rowHeight)));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, rowHeight, min, reserved]);

  return rows;
}
