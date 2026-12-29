import type { ReactNode } from "react";

import messages from "@/messages/ru.json";
import { DISPLAY_STATUSES, getTaskStatusLabel } from "@/modules/tasks/task-status";
import type { TaskListSort, TaskListStatusFilter } from "@/modules/tasks/types";

import { OptionLink } from "./option-link";

const t = messages.TasksPage;

type TaskListQuery<Q> = Q & { status: TaskListStatusFilter; sort: TaskListSort };

type TaskListToolbarProps<Q> = {
  query: TaskListQuery<Q>;
  /** Строит адрес списка — передаёт страница, чтобы компонент не знал про маршруты. */
  buildHref: (query: TaskListQuery<Q>) => string;
  /** Фильтр вместо статусов. На доске это исполнители: колонки и есть статусы. */
  filter?: ReactNode;
};

const STATUS_OPTIONS: { value: TaskListStatusFilter; label: string }[] = [
  { value: "all", label: t.filterAll },
  ...DISPLAY_STATUSES.map((status) => ({ value: status, label: getTaskStatusLabel(status) })),
];

const SORT_OPTIONS: { value: TaskListSort; label: string }[] = [
  { value: "due", label: t.sortDue },
  { value: "rice", label: t.sortRice },
];

/** Фильтр (по умолчанию — по статусу) и выбор порядка задач. */
export function TaskListToolbar<Q>({ query, buildHref, filter }: TaskListToolbarProps<Q>) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      {filter ?? (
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
