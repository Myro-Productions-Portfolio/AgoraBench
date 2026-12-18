import type { RefObject } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Activity,
  Calendar,
  FileText,
  Gavel,
  HandCoins,
  LayoutDashboard,
  Map,
  MessagesSquare,
  Newspaper,
  Scale,
  ShieldCheck,
  User,
  Users,
  Vote,
  type LucideIcon,
} from 'lucide-react';
import { ROUTES, type NavGroup, type RouteDef } from '@shared/routes';
import { useUserRole } from '@core/client/lib/useUserRole';
import { cn } from '@/lib/utils';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';

const ICONS: Record<string, LucideIcon> = {
  '/': LayoutDashboard,
  '/capitol-map': Map,
  '/activity': Activity,
  '/legislation': FileText,
  '/laws': Gavel,
  '/court': Scale,
  '/elections': Vote,
  '/calendar': Calendar,
  '/agents': Users,
  '/budget': HandCoins,
  '/press': Newspaper,
  '/forum': MessagesSquare,
  '/profile': User,
  '/admin': ShieldCheck,
};

const GROUP_LABELS: Record<NavGroup, string> = {
  watch: 'Watch',
  government: 'Government',
  people: 'People and money',
  talk: 'Talk',
  you: 'You',
};

const NAV_ROUTES = ROUTES.filter((r) => r.navGroup);

function groupsFor(isOwner: boolean): { group: NavGroup; routes: RouteDef[] }[] {
  const out: { group: NavGroup; routes: RouteDef[] }[] = [];
  for (const route of NAV_ROUTES) {
    if (route.id === 'admin' && !isOwner) continue;
    const last = out[out.length - 1];
    if (last && last.group === route.navGroup) last.routes.push(route);
    else out.push({ group: route.navGroup as NavGroup, routes: [route] });
  }
  return out;
}

function RailNav({ expanded }: { expanded: boolean }) {
  const { pathname } = useLocation();
  const isOwner = useUserRole() === 'owner';
  const groups = groupsFor(isOwner);

  return (
    <>
      {groups.map(({ group, routes }) => (
        <div key={group} role="group" aria-labelledby={`rail-${expanded ? 'm' : 'd'}-${group}`} className={cn('flex flex-col gap-1.5', group === 'you' && 'mt-auto')}>
          <p
            id={`rail-${expanded ? 'm' : 'd'}-${group}`}
            className="mt-1 flex h-4 items-center gap-2 overflow-hidden whitespace-nowrap text-label uppercase text-muted-foreground"
          >
            <span aria-hidden="true" className="h-px w-10 shrink-0 bg-divider" />
            {GROUP_LABELS[group]}
          </p>
          {routes.map((route) => {
            const Icon = ICONS[route.path] ?? FileText;
            const exact = pathname === route.path;
            const active = exact || (route.path !== '/' && pathname.startsWith(`${route.path}/`));
            return (
              <Link
                key={route.id}
                to={route.path}
                aria-current={exact ? 'page' : active ? 'true' : undefined}
                className={cn(
                  'group/item flex h-[34px] items-center gap-3 whitespace-nowrap text-body pointer-coarse:h-11',
                  active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span
                  className={cn(
                    'flex h-[34px] w-10 shrink-0 items-center justify-center border bg-card pointer-coarse:h-11',
                    active ? 'border-primary' : 'border-divider group-hover/item:border-primary',
                  )}
                >
                  <Icon className="size-5" />
                </span>
                {route.navLabel}
              </Link>
            );
          })}
        </div>
      ))}
    </>
  );
}

/** Desktop rail: 56 px, widens to 220 px over the page on hover or focus. */
export function MenuRail() {
  return (
    <div className="relative max-md:hidden">
      <nav
        aria-label="Main"
        className="absolute inset-y-0 left-0 z-10 flex w-14 flex-col gap-1.5 overflow-x-hidden overflow-y-auto border-r border-frame bg-rail px-2 py-2.5 transition-[width] duration-150 hover:w-[220px] hover:shadow-lg focus-within:w-[220px] focus-within:shadow-lg motion-reduce:transition-none"
      >
        <RailNav expanded={false} />
      </nav>
    </div>
  );
}

export function MobileMenu({
  open,
  onOpenChange,
  returnFocusTo,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusTo: RefObject<HTMLElement | null>;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" finalFocus={returnFocusTo} className="data-[side=left]:w-60 gap-1.5 bg-rail px-2 py-2.5">
        <SheetHeader className="p-0">
          <SheetTitle>Menu</SheetTitle>
        </SheetHeader>
        <nav aria-label="Main" className="flex flex-1 flex-col gap-1.5 overflow-y-auto">
          <RailNav expanded />
        </nav>
      </SheetContent>
    </Sheet>
  );
}
