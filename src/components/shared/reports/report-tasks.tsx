import Link from "next/link";

import { StatusBadge } from "@/components/shared/status-badge";
import { formatNumber } from "@/lib/format";
import messages from "@/messages/ru.json";
import { describeTask } from "@/modules/reports/describe-task";
import type { WeeklyReport } from "@/modules/reports/types";
import type { TaskListItem } from "@/modules/tasks/types";

const t = messages.Report.tasks;

const LINK =
  "rounded-sm font-medium break-words text-heading underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring";

function TaskGroup({
  title,
  tasks,
  empty,
}: {
  title: string;
  tasks: TaskListItem[];
  empty: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">
        {title}
        {tasks.length > 0 && ` (${tasks.length})`}
      </h3>
      {tasks.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {tasks.map((task) => (
            <li key={task.id} className="flex flex-col gap-1 text-sm">
              <Link href={`/tasks/${task.id}`} className={`${LINK} self-start`}>
                {task.title}
              </Link>
              <span className="text-muted-foreground">{describeTask(task)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Сколько задач в каждом статусе и какие просрочены, созданы и закрыты. */
export function ReportTasks({ tasks }: { tasks: WeeklyReport["tasks"] }) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t.byStatus}</h3>
        <ul className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
          {tasks.byStatus.map(({ status, count }) => (
            <li key={status} className="flex items-center gap-2">
              <StatusBadge status={status} />
              <span className="font-semibold tabular-nums">{formatNumber(count)}</span>
            </li>
          ))}
          <li className="flex items-center gap-2">
            {t.total}
            <span className="font-semibold tabular-nums">{formatNumber(tasks.total)}</span>
          </li>
        </ul>
      </div>
      <TaskGroup title={t.overdue} tasks={tasks.overdue} empty={t.noOverdue} />
      <div className="grid gap-5 md:grid-cols-2">
        <TaskGroup title={t.created} tasks={tasks.created} empty={t.noCreated} />
        <TaskGroup title={t.closed} tasks={tasks.closed} empty={t.noClosed} />
      </div>
    </>
  );
}
