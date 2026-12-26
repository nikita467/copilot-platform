"use client";

import { MenuIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import { AppLogo } from "@/components/shared/app-shell/app-logo";
import { SidebarNav } from "@/components/shared/app-shell/sidebar-nav";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

/** Кнопка-«бургер» и выдвижное меню. Видны только на телефоне. footer — кто вошёл и «Выйти». */
export function MobileNav({ footer }: { footer?: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button variant="ghost" size="icon" aria-label="Открыть меню" className="md:hidden" />
        }
      >
        <MenuIcon aria-hidden />
      </SheetTrigger>
      <SheetContent
        side="left"
        className="gap-0 border-sidebar-border bg-sidebar text-sidebar-foreground data-[side=left]:w-55"
      >
        <SheetTitle className="sr-only">Меню разделов</SheetTitle>
        <div className="flex h-14 items-center px-4">
          <AppLogo />
        </div>
        <div className="flex-1 overflow-y-auto px-2 py-4">
          <SidebarNav onNavigate={() => setOpen(false)} />
        </div>
        {footer}
      </SheetContent>
    </Sheet>
  );
}
