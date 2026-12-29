import Link from "next/link";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";

type OptionLinkProps = { href: string; active: boolean; children: ReactNode };

/**
 * Ссылка-«чип». Обычная ссылка: Tab и Enter работают сами, адрес можно сохранить.
 * Выбранный вариант помечен aria-current — скринридер скажет «текущий».
 */
export function OptionLink({ href, active, children }: OptionLinkProps) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      scroll={false}
      className={buttonVariants({ variant: active ? "secondary" : "outline", size: "sm" })}
    >
      {children}
    </Link>
  );
}
