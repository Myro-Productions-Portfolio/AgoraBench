import { useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useNewUi } from '@/lib/use-new-ui';
import { GlobalSearch } from '@core/client/components/GlobalSearch';
import { WikiDrawer } from '@core/client/components/WikiDrawer';
import { ToastContainer } from '@core/client/components/ToastContainer';
import { useLiveToasts } from '@core/client/lib/useLiveToasts';
import { useGlobalShortcuts } from '@core/client/lib/useGlobalShortcuts';
import { FrameKpisProvider } from './frame-kpis';
import { FrameActionsContext } from './frame-actions';
import { MenuRail, MobileMenu } from './MenuRail';
import { TopStrip } from './TopStrip';
import { LiveStrip } from './LiveStrip';
import { FooterBar } from './FooterBar';

export function AppFrame() {
  useNewUi();
  const { pathname } = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);
  const [wikiOpen, setWikiOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const burgerRef = useRef<HTMLButtonElement>(null);

  useLiveToasts();
  useGlobalShortcuts({
    toggleSearch: () => setSearchOpen((v) => !v),
    toggleWiki: () => setWikiOpen((v) => !v),
    closeAll: () => {
      setSearchOpen(false);
      setWikiOpen(false);
      setNavOpen(false);
    },
  });

  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  const actions = useMemo(() => ({ openSearch: () => setSearchOpen(true) }), []);

  return (
    <FrameActionsContext value={actions}>
      <FrameKpisProvider>
        <a
          href="#main"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById('main')?.focus();
          }}
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-primary focus:px-3 focus:py-2 focus:text-button focus:text-primary-foreground"
        >
          Skip to content
        </a>
        <div className="grid h-dvh grid-cols-[56px_minmax(0,1fr)] overflow-hidden bg-background text-foreground max-md:grid-cols-[minmax(0,1fr)]">
          <MenuRail />
          <div className="grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto]">
            <header className="border-b border-frame bg-rail">
              <TopStrip
                burgerRef={burgerRef}
                navOpen={navOpen}
                onOpenMenu={() => setNavOpen(true)}
                onOpenSearch={() => setSearchOpen(true)}
              />
              <div className="mt-3 max-md:mt-2">
                <LiveStrip />
              </div>
            </header>
            <main
              id="main"
              tabIndex={-1}
              className="flex min-h-0 scroll-pt-2.5 flex-col gap-2.5 overflow-auto p-2.5 outline-none max-md:p-2"
            >
              <Outlet />
            </main>
            <FooterBar />
          </div>
        </div>
        <MobileMenu open={navOpen} onOpenChange={setNavOpen} returnFocusTo={burgerRef} />
        <GlobalSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
        <WikiDrawer isOpen={wikiOpen} onClose={() => setWikiOpen(false)} />
        <ToastContainer />
      </FrameKpisProvider>
    </FrameActionsContext>
  );
}
