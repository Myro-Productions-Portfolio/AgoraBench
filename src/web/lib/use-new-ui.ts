import { useLayoutEffect } from 'react';

/** Marks the document as using the new tokens (`html[data-ui="new"]`) while mounted. */
export function useNewUi(): void {
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.dataset.ui = 'new';
    return () => {
      delete html.dataset.ui;
    };
  }, []);
}
