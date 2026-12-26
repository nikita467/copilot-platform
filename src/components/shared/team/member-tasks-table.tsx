import Link from "next/link";

import { StatusBadge } from "@/components/shared/status-badge";
import {
  CELL,
  HEAD_CELL,
  NUMBER_CELL,
  NUMBER_HEAD_CELL,
  SCROLL_REGION,
} from "@/components/shared/team/table-styles";
import { fillTemplate } from "@/lib/fill-template";
import { formatDueDate, formatHours } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { MemberWorkload } from "@/modules/team/service";

const t = messages.Team;
const columns = messages.TasksPage.columns;

/** Незавершённые задачи участника: часы, срок, статус и сумма часов внизу. */
export function MemberTasksTable({ load, tasks }: Pick<MemberWorkload, "load" | "tasks">) {
  return (
    <div role="region" aria-label={t.tasksScrollRegion} tabIndex={0} className={SCROLL_REGION}>
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">
          {fillTemplate(t.tasksCaption, { name: load.fullName })}
        </caption>
        <thead>
          <tr>
            <th scope="col" className={HEAD_CELL}>
              {columns.title}
            </th>
            <th scope="col" className={NUMBER_HEAD_CELL}>
              {columns.estimate}
            </th>
            <th scope="col" aria-sort="ascending" className={NUMBER_HEAD_CELL}>
              {columns.dueDate}
            </th>
            <th scope="col" className={HEAD_CELL}>
              {columns.status}
            </th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <tr key={task.id} className="border-t">
              <th scope="row" className={`${CELL} min-w-48 text-left font-medium`}>
                <Link
                  href={`/tasks/${task.id}`}
                  className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
                >
                  {task.title}
                </Link>
              </th>
              <td className={NUMBER_CELL}>{formatHours(task.estimateHours)}</td>
              <td className={NUMBER_CELL}>
                {task.dueDate ? (
                  <time dateTime={task.dueDate}>{formatDueDate(task.dueDate)}</time>
                ) : (
                  formatDueDate(null)
                )}
              </td>
              <td className={CELL}>
                <StatusBadge status={task.displayStatus} />
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t font-medium">
            <th scope="row" className={`${CELL} text-left`}>
              {t.total}
            </th>
            <td className={NUMBER_CELL}>{formatHours(load.busyHours)}</td>
            <td colSpan={2} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
