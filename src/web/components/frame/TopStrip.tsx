import type { RefObject } from 'react';
import { Link } from 'react-router-dom';
import { SignInButton, useUser } from '@clerk/clerk-react';
import { Eye, Menu } from 'lucide-react';
import { useFrameKpiList } from './frame-kpis';

const TOOL =
  'inline-flex min-h-9 items-center gap-1.5 border border-divider bg-secondary px-2.5 text-button text-secondary-foreground hover:border-primary hover:text-primary pointer-coarse:min-h-11';

function Arrow({ children }: { children: string }) {
  return (
    <span aria-hidden="true" className="inline-block text-lg leading-[0]">
      {children}
    </span>
  );
}

function isPreview(): boolean {
  try {
    return localStorage.getItem('agora.ui') === 'preview';
  } catch {
    return false;
  }
}

export function TopStrip({
  burgerRef,
  navOpen,
  onOpenMenu,
  onOpenSearch,
}: {
  burgerRef: RefObject<HTMLButtonElement | null>;
  navOpen: boolean;
  onOpenMenu: () => void;
  onOpenSearch: () => void;
}) {
  const kpis = useFrameKpiList();
  const { isSignedIn, isLoaded } = useUser();

  return (
    <div className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-2 px-2.5 pt-2 md:grid-cols-[minmax(max-content,1fr)_minmax(0,auto)_minmax(max-content,1fr)] md:gap-3 md:px-[18px] md:pt-3.5">
      <button
        ref={burgerRef}
        type="button"
        aria-label="Open menu"
        aria-expanded={navOpen}
        aria-haspopup="dialog"
        onClick={onOpenMenu}
        className="inline-flex size-11 items-center justify-center border border-divider bg-secondary text-foreground md:hidden"
      >
        <Menu className="size-5" />
      </button>

      {kpis.length > 0 ? (
        <ul
          aria-label="Page figures"
          className="grid grid-cols-2 gap-1.5 max-md:order-last max-md:col-span-3 md:inline-grid md:auto-cols-fr md:grid-flow-col md:justify-self-start md:gap-2.5"
        >
          {kpis.map((k) => (
            <li key={k.label} className="border border-primary bg-kpi/90 px-2 py-1.5 text-center whitespace-nowrap md:px-4 md:py-2">
              <div className="text-xl font-semibold tabular-nums text-primary md:text-kpi-num">{k.value}</div>
              <div className="text-label uppercase text-muted-foreground">{k.label}</div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="max-md:hidden" />
      )}

      <Link
        to="/"
        className="min-w-0 max-w-full truncate justify-self-start px-0 font-serif text-xl font-bold tracking-[0.12em] text-primary md:justify-self-center md:px-2 md:tracking-[0.08em] min-[1500px]:text-display min-[1500px]:tracking-[0.12em]"
      >
        AGORA BENCH
      </Link>

      <div className="flex shrink-0 items-center justify-end gap-1.5 md:gap-2">
        {isPreview() && (
          <span
            title="Preview"
            className="inline-flex size-6 shrink-0 items-center justify-center border border-dashed border-soon text-label text-soon max-md:hidden min-[1500px]:w-auto min-[1500px]:px-1.5"
          >
            <Eye className="size-3.5 min-[1500px]:hidden" />
            <span className="sr-only min-[1500px]:not-sr-only">Preview</span>
          </span>
        )}
        <button type="button" onClick={onOpenSearch} aria-keyshortcuts="Meta+K Control+K" title="Search (Cmd+K)" className={`${TOOL} max-md:hidden`}>
          Search
          <kbd aria-hidden="true" className="font-mono text-code text-muted-foreground">⌘K</kbd>
        </button>
        {isLoaded &&
          (isSignedIn ? (
            <Link to="/profile" className={`${TOOL} max-md:hidden`}>
              Profile
            </Link>
          ) : (
            <SignInButton mode="modal">
              <button type="button" className={`${TOOL} max-md:hidden`}>
                Sign in
              </button>
            </SignInButton>
          ))}
        <Link
          to="/capitol-map"
          className="inline-flex min-h-9 items-center gap-1.5 border border-primary bg-primary px-2.5 text-button font-semibold whitespace-nowrap text-primary-foreground hover:bg-primary/80 pointer-coarse:min-h-11"
        >
          Enter map <Arrow>▸</Arrow>
        </Link>
      </div>
    </div>
  );
}
