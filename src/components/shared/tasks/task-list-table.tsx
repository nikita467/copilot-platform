import Link from "next/link";

import { StatusBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar/user-avatar";
import { formatDueDate, formatHours, formatRice } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { TaskListItem, TaskListSort } from "@/modules/tasks/types";

const t = messages.TasksPage;

const HEAD_CELL = "px-4 py-3 text-left text-xs font-medium text-muted-foreground";
const NUMBER_HEAD_CELL = `${HEAD_CELL} text-right`;
const CELL = "px-4 py-3 align-middle";
const NUMBER_CELL = `${CELL} text-right tabular-nums whitespace-nowrap`;

function AssigneeCell({ name }: { name: string | null }) {
  if (name === null) return <span className="text-muted-foreground">{t.unassigned}</span>;
  return (
    <span className="flex items-center gap-2">
      {/* Имя написано рядом, поэтому аватар скрыт от скринридера — иначе имя прозвучит дважды. */}
      <span aria-hidden>
        <UserAvatar name={name} size="sm" />
      </span>
      <span className="whitespace-nowrap">{name}</span>
    </span>
  );
}

function TaskRow({ task }: { task: TaskListItem }) {
  return (
    <tr className="border-t">
      <th scope="row" className={`${CELL} min-w-48 text-left font-medium text-card-foreground`}>
        <Link
          href={`/tasks/${task.id}`}
          className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
        >
          {task.title}
        </Link>
      </th>
      <td className={CELL}>
        <AssigneeCell name={task.assigneeName} />
      </td>
      <td className={NUMBER_CELL}>{formatHours(task.estimateHours)}</td>
      <td className={NUMBER_CELL}>
        {task.dueDate ? (
          <time dateTime={task.dueDate}>{formatDueDate(task.dueDate)}</time>
        ) : (
          formatDueDate(null)
        )}
      </td>
      <td className={NUMBER_CELL}>{formatRice(task.riceScore)}</td>
      <td className={CELL}>
        <StatusBadge status={task.displayStatus} />
      </td>
    </tr>
  );
}

type TaskListTableProps = {
  items: TaskListItem[];
  sort: TaskListSort;
};

/**
 * Таблица задач. На узком экране листается вбок: обёртка получает фокус (tabIndex),
 * чтобы прокручивать её стрелками с клавиатуры.
 */
export function TaskListTable({ items, sort }: TaskListTableProps) {
  return (
    <div
      role="region"
      aria-label={t.scrollRegion}
      tabIndex={0}
      className="overflow-x-auto rounded-xl border bg-card outline-none focus-visible:ring-3 focus-visible:ring-ring"
    >
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{t.tableCaption}</caption>
        <thead>
          <tr>
            <th scope="col" className={HEAD_CELL}>
              {t.columns.title}
            </th>
            <th scope="col" className={HEAD_CELL}>
              {t.columns.assignee}
            </th>
            <th scope="col" className={NUMBER_HEAD_CELL}>
              {t.columns.estimate}
            </th>
            <th
              scope="col"
              aria-sort={sort === "due" ? "ascending" : undefined}
              className={NUMBER_HEAD_CELL}
            >
              {t.columns.dueDate}
            </th>
            <th
              scope="col"
              aria-sort={sort === "rice" ? "descending" : undefined}
              className={NUMBER_HEAD_CELL}
            >
              {t.columns.rice}
            </th>
            <th scope="col" className={HEAD_CELL}>
              {t.columns.status}
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((task) => (
            <TaskRow key={task.id} task={task} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
