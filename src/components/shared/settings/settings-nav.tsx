import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";

const t = messages.Settings.nav;

const TABS = [
  { id: "profile", href: "/settings", label: t.profile },
  { id: "team", href: "/settings/team", label: t.team },
] as const;

/** Вкладки настроек. Это ссылки на страницы, поэтому nav и aria-current, а не role="tab". */
export function SettingsNav({ current }: { current: (typeof TABS)[number]["id"] }) {
  return (
    <nav aria-label={t.label}>
      <ul className="flex gap-2">
        {TABS.map(({ id, href, label }) => (
          <li key={id}>
            <Link
              href={href}
              aria-current={id === current ? "page" : undefined}
              className={buttonVariants({
                variant: id === current ? "secondary" : "outline",
                size: "sm",
              })}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
