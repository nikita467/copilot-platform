import { Suspense } from "react";

import { MobileNav } from "@/components/shared/app-shell/mobile-nav";
import { SectionTitle } from "@/components/shared/app-shell/section-title";
import { AssistantIconButton } from "@/components/shared/assistant/assistant-button";
import { NotificationBell } from "@/components/shared/notifications/notification-bell";
import { CurrentUserMenu, CurrentUserPanel } from "@/components/shared/auth/current-user";
import { RoleGate } from "@/components/shared/auth/role-gate";
import { GlobalSearch } from "@/components/shared/search/global-search";
import { MobileSearch } from "@/components/shared/search/mobile-search";
import { NewTaskButton } from "@/components/shared/tasks/new-task/new-task-button";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Skeleton } from "@/components/ui/skeleton";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-1 border-b border-border bg-background px-4 sm:gap-2 md:gap-4 md:px-6">
      <MobileNav footer={<CurrentUserPanel />} />
      <div className="min-w-0 flex-1">
        <SectionTitle />
      </div>

      <GlobalSearch />
      <MobileSearch />

      <Suspense fallback={<Skeleton className="h-8 w-9 motion-reduce:animate-none sm:w-32" />}>
        <RoleGate permission="tasks.edit">
          <NewTaskButton />
        </RoleGate>
      </Suspense>

      <AssistantIconButton />

      <NotificationBell />

      <ThemeToggle />

      {/* На телефоне места нет: там имя и «Выйти» — внизу выдвижного меню. */}
      <div className="hidden sm:block">
        <CurrentUserMenu />
      </div>
    </header>
  );
}
