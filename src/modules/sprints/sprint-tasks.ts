import { toLocalIsoDate } from "@/lib/date";
import type { AuditFields } from "@/modules/audit/schema";
import type { SprintTaskView, SprintTotals } from "@/modules/sprints/types";
import { getDisplayStatus, TASK_STATUSES, type TaskStatus } from "@/modules/tasks/task-status";

// Задачи спринта для экрана. Только чистые функции: базу и журнал читает сервис.

/** Изменение задачи из журнала: что было до него. */
export type TaskChange = { entityId: string; createdAt: Date; before: AuditFields | null };

export type TaskFacts = { status: TaskStatus; estimateHours: number | null };

const isStatus = (value: unknown): value is TaskStatus =>
  (TASK_STATUSES as readonly unknown[]).includes(value);

/**
 * Статус и оценка задачи в момент `at`. Берём нынешние и откатываем изменения, сделанные позже:
 * в самом раннем из них записано, что было до него. `changes` — в любом порядке, только этой задачи.
 */
export function getFactsAt(current: TaskFacts, changes: TaskChange[], at: Date): TaskFacts {
  const later = changes
    .filter(({ createdAt }) => createdAt > at)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const firstBefore = (key: string) =>
    later.find(({ before }) => before !== null && key in before)?.before?.[key];
  const status = firstBefore("status");
  const hours = firstBefore("estimateHours");
  return {
    status: isStatus(status) ? status : current.status,
    // null в журнале — оценки тогда не было; undefined — её с тех пор не меняли.
    estimateHours: hours === null || typeof hours === "number" ? hours : current.estimateHours,
  };
}

export type SprintTaskSource = TaskFacts & {
  id: string;
  taskId: string;
  title: string;
  assigneeName: string | null;
  dueDate: string | null;
  addedAt: Date;
};

type SprintSource = { startDate: string; closedAt: Date | null };

export function toSprintTaskView(
  sprint: SprintSource,
  task: SprintTaskSource,
  changes: TaskChange[],
  today: string,
): SprintTaskView {
  const { closedAt } = sprint;
  const facts = closedAt === null ? task : getFactsAt(task, changes, closedAt);
  return {
    id: task.id,
    taskId: task.taskId,
    title: task.title,
    assigneeName: task.assigneeName,
    estimateHours: facts.estimateHours,
    status: facts.status,
    // «Просрочено» — про сегодня, поэтому в закрытом спринте показываем статус как есть.
    displayStatus:
      closedAt === null
        ? getDisplayStatus({ status: facts.status, dueDate: task.dueDate }, today)
        : facts.status,
    addedAt: task.addedAt.toISOString(),
    addedLater: toLocalIsoDate(task.addedAt) > sprint.startDate,
    unfinished: closedAt !== null && facts.status !== "done",
  };
}

const sumHours = (tasks: TaskFacts[]) =>
  tasks.reduce((sum, { estimateHours }) => sum + (estimateHours ?? 0), 0);

export function getSprintTotals(tasks: TaskFacts[]): SprintTotals {
  const done = tasks.filter(({ status }) => status === "done");
  return {
    tasks: tasks.length,
    done: done.length,
    hours: sumHours(tasks),
    doneHours: sumHours(done),
    unestimated: tasks.filter(({ estimateHours }) => estimateHours === null).length,
  };
}
