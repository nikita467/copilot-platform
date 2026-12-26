import { ListIcon, ListOrderedIcon, SquareKanbanIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";

const t = messages.TasksPage;

type View = "list" | "board" | "backlog";

const VIEWS: { value: View; label: string; icon: LucideIcon }[] = [
  { value: "list", label: t.viewList, icon: ListIcon },
  { value: "board", label: t.viewBoard, icon: SquareKanbanIcon },
  { value: "backlog", label: t.viewBacklog, icon: ListOrderedIcon },
];

type TaskViewSwitcherProps = {
  current: View;
  /** Адрес страницы с нужным видом — передаёт страница, чтобы компонент не знал про маршруты. */
  hrefFor: (view: View) => string;
};

/**
 * Переключатель «Список / Доска». Это ссылки: вид живёт в адресе, его можно сохранить
 * и отправить. Выбранный вариант помечен aria-current.
 */
export function TaskViewSwitcher({ current, hrefFor }: TaskViewSwitcherProps) {
  return (
    <nav aria-label={t.viewLabel}>
      <ul className="flex gap-2">
        {VIEWS.map(({ value, label, icon: Icon }) => {
          const active = value === current;
          return (
            <li key={value}>
              <Link
                href={hrefFor(value)}
                aria-current={active ? "true" : undefined}
                scroll={false}
                className={buttonVariants({
                  variant: active ? "secondary" : "outline",
                  size: "sm",
                })}
              >
                <Icon aria-hidden data-icon="inline-start" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
