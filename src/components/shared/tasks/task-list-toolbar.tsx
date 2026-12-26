import Link from "next/link";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";
import { DISPLAY_STATUSES, getTaskStatusLabel } from "@/modules/tasks/task-status";
import type { TaskListSort, TaskListStatusFilter } from "@/modules/tasks/types";

const t = messages.TasksPage;

type TaskListQuery<Q> = Q & { status: TaskListStatusFilter; sort: TaskListSort };

type TaskListToolbarProps<Q> = {
  query: TaskListQuery<Q>;
  /** Строит адрес списка — передаёт страница, чтобы компонент не знал про маршруты. */
  buildHref: (query: TaskListQuery<Q>) => string;
  /** На доске фильтра по статусу нет: колонки и есть статусы. */
  showStatusFilter?: boolean;
};

const STATUS_OPTIONS: { value: TaskListStatusFilter; label: string }[] = [
  { value: "all", label: t.filterAll },
  ...DISPLAY_STATUSES.map((status) => ({ value: status, label: getTaskStatusLabel(status) })),
];

const SORT_OPTIONS: { value: TaskListSort; label: string }[] = [
  { value: "due", label: t.sortDue },
  { value: "rice", label: t.sortRice },
];

/**
 * Ссылка-«чип». Обычная ссылка: Tab и Enter работают сами, адрес можно сохранить.
 * Выбранный вариант помечен aria-current — скринридер скажет «текущий».
 */
function OptionLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: ReactNode;
}) {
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

/** Фильтр по статусу и выбор порядка списка задач. */
export function TaskListToolbar<Q>({
  query,
  buildHref,
  showStatusFilter = true,
}: TaskListToolbarProps<Q>) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      {showStatusFilter && (
        <nav aria-label={t.filterLabel}>
          <ul className="flex flex-wrap gap-2">
            {STATUS_OPTIONS.map(({ value, label }) => (
              <li key={value}>
                <OptionLink
                  href={buildHref({ ...query, status: value })}
                  active={query.status === value}
                >
                  {label}
                </OptionLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <nav aria-label={t.sortLabel} className="lg:ml-auto">
        <ul className="flex flex-wrap gap-2">
          {SORT_OPTIONS.map(({ value, label }) => (
            <li key={value}>
              <OptionLink href={buildHref({ ...query, sort: value })} active={query.sort === value}>
                {label}
              </OptionLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
