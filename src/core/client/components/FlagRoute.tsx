import { Suspense, lazy, type ReactNode } from 'react';
import type { FlaggableRouteId } from '@shared/routes';
import { useUiMode } from '@/lib/ui-flags';
import { Layout } from './Layout';

const AppFrame = lazy(() => import('@/components/frame/AppFrame').then((m) => ({ default: m.AppFrame })));

/** Picks the page shell (legacy Layout or new AppFrame) for a flagged route. */
export function FlagShell({ id }: { id: FlaggableRouteId }) {
  const mode = useUiMode(id);
  if (mode === 'pending') return null;
  if (mode === 'old') return <Layout />;
  return (
    <Suspense fallback={null}>
      <AppFrame />
    </Suspense>
  );
}

/** Picks the page for a flagged route; `next` should be a lazy element. */
export function FlagPage({ id, old, next }: { id: FlaggableRouteId; old: ReactNode; next: ReactNode }) {
  const mode = useUiMode(id);
  if (mode === 'pending') return null;
  if (mode === 'old') return <>{old}</>;
  return <Suspense fallback={null}>{next}</Suspense>;
}
