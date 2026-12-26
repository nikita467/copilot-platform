import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";
import type { NotificationFilter } from "@/modules/notifications/types";

const t = messages.Notifications;

const FILTERS: { value: NotificationFilter; label: string }[] = [
  { value: "unread", label: t.filterUnread },
  { value: "all", label: t.filterAll },
];

type NotificationFilterSwitcherProps = {
  current: NotificationFilter;
  /** Адреса передаёт страница, чтобы компонент не знал про маршруты. */
  hrefs: Record<NotificationFilter, string>;
};

/** «Непрочитанные / Все». Это ссылки: фильтр живёт в адресе. Выбранный помечен aria-current. */
export function NotificationFilterSwitcher({ current, hrefs }: NotificationFilterSwitcherProps) {
  return (
    <nav aria-label={t.filterLabel}>
      <ul className="flex gap-2">
        {FILTERS.map(({ value, label }) => {
          const active = value === current;
          return (
            <li key={value}>
              <Link
                href={hrefs[value]}
                aria-current={active ? "true" : undefined}
                scroll={false}
                className={buttonVariants({
                  variant: active ? "secondary" : "outline",
                  size: "sm",
                })}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
