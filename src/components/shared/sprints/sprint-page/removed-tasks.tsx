import Link from "next/link";

import { fillTemplate } from "@/lib/fill-template";
import { formatDateTime } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { RemovedSprintTask } from "@/modules/sprints/types";

const t = messages.Sprints.sprint.removed;

type RemovedTasksProps = { sprintId: string; tasks: RemovedSprintTask[] };

/** Что убрали из спринта, когда и кто. Ничего не убирали — блока нет. */
export function RemovedTasks({ sprintId, tasks }: RemovedTasksProps) {
  if (tasks.length === 0) return null;
  const headingId = `sprint-removed-${sprintId}`;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h3 id={headingId} className="text-base font-semibold">
        {t.title}
      </h3>
      <ul className="flex flex-col divide-y rounded-xl border bg-card text-sm text-card-foreground">
        {tasks.map((task) => (
          <li key={task.id} className="flex flex-col gap-1 p-4">
            <Link
              href={`/tasks/${task.taskId}`}
              className="self-start rounded-sm break-words underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
            >
              {task.title}
            </Link>
            <p className="text-muted-foreground">
              {fillTemplate(t.item, {
                added: formatDateTime(new Date(task.addedAt)),
                removed: formatDateTime(new Date(task.removedAt)),
                name: task.removedBy,
              })}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
