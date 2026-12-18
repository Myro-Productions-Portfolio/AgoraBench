import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

/* G+key navigation map */
const GO_KEYS: Record<string, string> = {
  h: '/',             // Capitol (home)
  b: '/budget',       // Budget
  d: '/divergence',   // Divergence
  a: '/agents',       // Agents
  l: '/legislation',  // Legislative — Bills
  w: '/laws',         // laWs
  j: '/court',        // Judicial
  e: '/elections',    // Elections
  p: '/parties',      // Parties
  f: '/forum',        // Forum
  n: '/press',        // press room (News)
  v: '/activity',     // actiVity feed
  c: '/calendar',     // Calendar
  m: '/capitol-map',  // Map
  r: '/researcher',   // Researcher
  o: '/world',        // wOrld events
  y: '/city',         // capitol citY
};

interface ShortcutActions {
  toggleSearch: () => void;
  toggleWiki: () => void;
  closeAll: () => void;
}

/* Cmd+K search, ? wiki, Esc close, and g+key navigation */
export function useGlobalShortcuts(actions: ShortcutActions): void {
  const navigate = useNavigate();
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  const gPressedRef = useRef(false);
  const gTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement).isContentEditable;

      /* Cmd+K / Ctrl+K — search (always active) */
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        actionsRef.current.toggleSearch();
        return;
      }

      if (inInput) return; // don't steal keys from form inputs

      /* ? — wiki */
      if (e.key === '?') {
        e.preventDefault();
        actionsRef.current.toggleWiki();
        return;
      }

      /* Esc — close any open modal or dropdown */
      if (e.key === 'Escape') {
        actionsRef.current.closeAll();
        return;
      }

      /* G + key — go-to navigation (two-key chord, 1s window) */
      if (e.key.toLowerCase() === 'g' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        gPressedRef.current = true;
        if (gTimerRef.current) clearTimeout(gTimerRef.current);
        gTimerRef.current = setTimeout(() => { gPressedRef.current = false; }, 1000);
        return;
      }
      if (gPressedRef.current) {
        const dest = GO_KEYS[e.key.toLowerCase()];
        if (dest) {
          e.preventDefault();
          gPressedRef.current = false;
          if (gTimerRef.current) clearTimeout(gTimerRef.current);
          navigate(dest);
        }
      }
    };

    window.addEventListener('keydown', handler);
    return () => {
      window.removeEventListener('keydown', handler);
      if (gTimerRef.current) clearTimeout(gTimerRef.current);
    };
  }, [navigate]);
}
