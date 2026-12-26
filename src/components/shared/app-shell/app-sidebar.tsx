import { AppLogo } from "@/components/shared/app-shell/app-logo";
import { SidebarNav } from "@/components/shared/app-shell/sidebar-nav";

/**
 * Боковое меню 220px для планшета и компьютера. На телефоне его заменяет MobileNav.
 * Обычный div, а не aside: aside — «дополнительная информация», а областью навигации
 * служит вложенный <nav>.
 */
export function AppSidebar() {
  return (
    <div className="sticky top-0 hidden h-svh w-55 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
      <div className="flex h-14 items-center px-4">
        <AppLogo />
      </div>
      <div className="flex-1 overflow-y-auto px-2 py-4">
        <SidebarNav />
      </div>
    </div>
  );
}
