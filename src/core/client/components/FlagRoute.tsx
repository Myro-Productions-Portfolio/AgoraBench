import { Suspense, createContext, lazy, useContext, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { matchRoute, type FlaggableRouteId } from '@shared/routes';
import { useUiMode } from '@/lib/ui-flags';
import { Layout } from './Layout';
import { NewUiBoundary } from './NewUiBoundary';

const AppFrame = lazy(() => import('@/components/frame/AppFrame').then((m) => ({ default: m.AppFrame })));

const LegacyFrameContext = createContext(false);

function flagIdFor(pathname: string): FlaggableRouteId | null {
  const route = matchRoute(pathname);
  if (!route) return 'not-found';
  return route.id === 'laws' ? 'laws' : null;
}

/** One parent for every framed route, so the legacy Layout keeps a single tree position. */
export function FrameSwitch() {
  const mode = useUiMode(flagIdFor(useLocation().pathname));
  if (mode === 'pending') return null;
  if (mode === 'old') return <Layout />;
  return (
    <NewUiBoundary
      fallback={
        <LegacyFrameContext.Provider value={true}>
          <Layout />
        </LegacyFrameContext.Provider>
      }
    >
      <Suspense fallback={null}>
        <AppFrame />
      </Suspense>
    </NewUiBoundary>
  );
}

/** Picks the page for a flagged route; `next` should be a lazy element. */
export function FlagPage({ id, old, next }: { id: FlaggableRouteId; old: ReactNode; next: ReactNode }) {
  const mode = useUiMode(id);
  const inLegacyFrame = useContext(LegacyFrameContext);
  if (inLegacyFrame) return <>{old}</>;
  if (mode === 'pending') return null;
  if (mode === 'old') return <>{old}</>;
  return (
    <NewUiBoundary fallback={old}>
      <Suspense fallback={null}>{next}</Suspense>
    </NewUiBoundary>
  );
}
