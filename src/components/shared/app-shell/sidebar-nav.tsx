"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { isActivePath, NAV_ITEMS } from "@/components/shared/app-shell/nav-items";
import { cn } from "@/lib/utils";

type SidebarNavProps = {
  /** Вызывается после выбора пункта: по нему закрывается мобильное меню. */
  onNavigate?: () => void;
};

function NavList({ pathname, onNavigate }: SidebarNavProps & { pathname: string | null }) {
  return (
    <nav aria-label="Разделы">
      <ul className="flex flex-col gap-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname !== null && isActivePath(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium text-sidebar-foreground transition-colors outline-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-3 focus-visible:ring-sidebar-ring",
                  active && "bg-sidebar-accent text-sidebar-accent-foreground",
                )}
              >
                {active && (
                  <span
                    aria-hidden
                    className="absolute inset-y-1 left-0 w-1 rounded-r-full bg-sidebar-primary"
                  />
                )}
                <Icon aria-hidden className="size-4 shrink-0" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function ActiveNavList(props: SidebarNavProps) {
  return <NavList {...props} pathname={usePathname()} />;
}

/**
 * Меню разделов с подсветкой текущего. Suspense нужен на будущее: на страницах
 * с неизвестным при сборке адресом (например, /tasks/[id]) usePathname ждёт запроса.
 */
export function SidebarNav(props: SidebarNavProps) {
  return (
    <Suspense fallback={<NavList {...props} pathname={null} />}>
      <ActiveNavList {...props} />
    </Suspense>
  );
}
