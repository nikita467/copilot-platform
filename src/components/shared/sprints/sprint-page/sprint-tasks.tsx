import Link from "next/link";
import type { ReactNode } from "react";

import { SprintTaskList } from "@/components/shared/sprints/sprint-page/sprint-task-list";
import { StatusBadge } from "@/components/shared/status-badge";
import { fillTemplate } from "@/lib/fill-template";
import { formatDateTime, formatHours } from "@/lib/format";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { SprintTaskView } from "@/modules/sprints/types";

const t = messages.Sprints.sprint.tasks;

function Mark({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full border px-2 text-xs font-medium whitespace-nowrap",
        className,
      )}
    >
      {children}
    </span>
  );
}

function TaskSummary({ task }: { task: SprintTaskView }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2 text-sm">
      <Link
        href={`/tasks/${task.taskId}`}
        className="self-start rounded-sm font-medium break-words underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
      >
        {task.title}
      </Link>
      <p className="text-muted-foreground">
        {task.assigneeName ?? t.unassigned}
        <span aria-hidden> · </span>
        {formatHours(task.estimateHours)}
        <span aria-hidden> · </span>
        {fillTemplate(t.added, { date: formatDateTime(new Date(task.addedAt)) })}
      </p>
      <div className="flex flex-wrap gap-2">
        <StatusBadge status={task.displayStatus} />
        {task.unfinished && (
          <Mark className="border-warning/30 bg-warning/10 text-warning">{t.unfinished}</Mark>
        )}
        {task.addedLater && (
          <Mark className="border-border bg-muted text-foreground">{t.addedLater}</Mark>
        )}
      </div>
    </div>
  );
}

type SprintTasksProps = {
  sprintId: string;
  tasks: SprintTaskView[];
  canPlan: boolean;
  /** Кнопка справа от заголовка: «Добавить задачи». */
  actions: ReactNode;
};

/**
 * Задачи спринта. Строки рисует сервер, а список с кнопками «Убрать» — браузер: иначе время
 * добавления посчиталось бы в часовом поясе браузера и разошлось с остальной страницей.
 */
export function SprintTasks({ tasks, ...props }: SprintTasksProps) {
  return (
    <SprintTaskList
      {...props}
      rows={tasks.map((task) => ({
        id: task.id,
        taskId: task.taskId,
        title: task.title,
        summary: <TaskSummary task={task} />,
      }))}
    />
  );
}
