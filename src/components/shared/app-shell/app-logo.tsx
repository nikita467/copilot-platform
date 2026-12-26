import { CompassIcon } from "lucide-react";
import Link from "next/link";

import { HOME_HREF } from "@/components/shared/app-shell/nav-items";

export function AppLogo() {
  return (
    <Link
      href={HOME_HREF}
      className="flex items-center gap-2 rounded-lg font-semibold text-heading outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring"
    >
      <span className="flex size-7 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
        <CompassIcon aria-hidden className="size-4" />
      </span>
      Ко-Пилот
    </Link>
  );
}
