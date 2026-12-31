import Link from "next/link";
import type { ReactNode } from "react";

import { StatusBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar/user-avatar";
import { formatDueDate, formatHours } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { SprintLink } from "@/modules/sprints/types";
import type { TaskCard } from "@/modules/tasks/types";

const t = messages.TaskCard;

export const TASK_TITLE_ID = "task-title";

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

function Assignee({ name }: { name: string | null }) {
  if (name === null) return <span className="text-muted-foreground">{t.unassigned}</span>;
  return (
    <span className="flex items-center gap-2">
      {/* Имя написано рядом, поэтому аватар скрыт от скринридера — иначе имя прозвучит дважды. */}
      <span aria-hidden>
        <UserAvatar name={name} size="sm" />
      </span>
      {name}
    </span>
  );
}

type TaskDetailsProps = {
  task: TaskCard;
  /** Спринт задачи: открытый или последний закрытый. */
  sprint: SprintLink | null;
  /** Действия рядом с названием: например, «Редактировать». */
  actions?: ReactNode;
  /** Блок под полями: например, быстрая смена статуса. */
  footer?: ReactNode;
};

/** Название и главные поля задачи. */
export function TaskDetails({ task, sprint, actions, footer }: TaskDetailsProps) {
  return (
    <section
      aria-labelledby={TASK_TITLE_ID}
      className="flex flex-col gap-6 rounded-xl border bg-card p-6 text-card-foreground"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        {/* h2: h1 страницы — название раздела «Задачи» в шапке. */}
        <h2 id={TASK_TITLE_ID} className="min-w-0 text-xl font-semibold break-words">
          {task.title}
        </h2>
        {actions}
      </div>
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Detail label={t.fields.status}>
          <StatusBadge status={task.displayStatus} />
        </Detail>
        <Detail label={t.fields.assignee}>
          <Assignee name={task.assigneeName} />
        </Detail>
        <Detail label={t.fields.estimate}>{formatHours(task.estimateHours)}</Detail>
        <Detail label={t.fields.dueDate}>
          {task.dueDate ? (
            <time dateTime={task.dueDate}>{formatDueDate(task.dueDate)}</time>
          ) : (
            formatDueDate(null)
          )}
        </Detail>
        <Detail label={t.fields.sprint}>
          {sprint ? (
            <Link
              href={`/sprints/${sprint.id}`}
              className="rounded-sm break-words underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
            >
              {sprint.title}
            </Link>
          ) : (
            <span className="text-muted-foreground">{t.noSprint}</span>
          )}
        </Detail>
      </dl>
      {footer}
    </section>
  );
}
