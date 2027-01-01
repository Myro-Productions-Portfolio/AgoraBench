import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export interface FrameKpi {
  label: string;
  value: string;
}

const KpiValueContext = createContext<readonly FrameKpi[]>([]);
const KpiSetterContext = createContext<(kpis: readonly FrameKpi[]) => void>(() => {});

export function FrameKpisProvider({ children }: { children: ReactNode }) {
  const [kpis, setKpis] = useState<readonly FrameKpi[]>([]);
  return (
    <KpiSetterContext value={setKpis}>
      <KpiValueContext value={kpis}>{children}</KpiValueContext>
    </KpiSetterContext>
  );
}

export function useFrameKpiList(): readonly FrameKpi[] {
  return useContext(KpiValueContext);
}

/** A page calls this to fill the four KPI cards in the top strip; they clear when the page unmounts. */
export function useFrameKpis(kpis: readonly FrameKpi[]): void {
  const set = useContext(KpiSetterContext);
  const key = JSON.stringify(kpis);
  useEffect(() => {
    set(JSON.parse(key) as FrameKpi[]);
    return () => set([]);
  }, [key, set]);
}
