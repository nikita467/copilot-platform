import { shiftIsoDate } from "@/lib/date";
import { withTransaction, type DbTransaction } from "@/lib/db/client";
import messages from "@/messages/ru.json";
import { listTaskChangesAfter, recordAuditEvent } from "@/modules/audit/service";
import type { AuditEventInput } from "@/modules/audit/types";
import { can, ROLE_FORBIDDEN, type Actor, type RoleForbidden } from "@/modules/auth/permissions";
import {
  findOverlappingSprint,
  findSprint,
  findSprintOfTask,
  insertSprint,
  insertSprintTasks,
  listPlannedTaskIds,
  listRemovedTasks,
  listSprints,
  listSprintTaskHistory,
  listSprintTasks,
  lockSprint,
  lockSprintDates,
  lockSprintTask,
  lockTasks,
  markSprintClosed,
  markSprintTaskRemoved,
  updateSprintFields,
  type SprintTaskWithTask,
} from "@/modules/sprints/repository";
import type { SprintRow } from "@/modules/sprints/schema";
import { getBurndownStart, getSprintBurndown } from "@/modules/sprints/sprint-burndown";
import { getDayEnd, getSprintDay, pickSprintDay } from "@/modules/sprints/sprint-day";
import type { SprintInput } from "@/modules/sprints/sprint-form-schema";
import { getSprintState } from "@/modules/sprints/sprint-state";
import { getSprintTotals, toSprintTaskView, type TaskChange } from "@/modules/sprints/sprint-tasks";
import type {
  SprintBurndown,
  SprintCandidate,
  SprintDay,
  SprintLink,
  SprintListItem,
  SprintTaskView,
  SprintView,
} from "@/modules/sprints/types";
import { getTaskList } from "@/modules/tasks/service";
import { listTeamMembers } from "@/modules/team/repository";

// Бизнес-правила спринтов (ADR 0022). Каждое изменение и его событие — в одной транзакции.
// Создаёт, правит и закрывает владелец; задачи добавляют и убирают владелец и участник.

// --- Чтение: доступно всем ролям ---

/** Изменения задач закрытых спринтов после закрытия: по ним видно, какими задачи были тогда. */
async function loadChanges(
  rows: SprintRow[],
  links: SprintTaskWithTask[],
): Promise<Map<string, TaskChange[]>> {
  const closedAt = new Map(rows.flatMap((row) => (row.closedAt ? [[row.id, row.closedAt]] : [])));
  const taskIds = links
    .filter(({ link }) => closedAt.has(link.sprintId))
    .map(({ task }) => task.id);
  if (taskIds.length === 0) return new Map();
  const earliest = new Date(Math.min(...[...closedAt.values()].map((date) => date.getTime())));
  const changes = await listTaskChangesAfter([...new Set(taskIds)], earliest);
  return Map.groupBy(changes, ({ entityId }) => entityId);
}

function toTaskViews(
  sprint: SprintRow,
  links: SprintTaskWithTask[],
  changes: Map<string, TaskChange[]>,
  today: string,
): SprintTaskView[] {
  return links
    .filter(({ link }) => link.sprintId === sprint.id)
    .map(({ link, task, assigneeName }) =>
      toSprintTaskView(
        sprint,
        {
          id: link.id,
          taskId: task.id,
          title: task.title,
          assigneeName,
          status: task.status,
          estimateHours: task.estimateHours,
          dueDate: task.dueDate,
          addedAt: link.addedAt,
        },
        changes.get(task.id) ?? [],
        today,
      ),
    );
}

const toListItem = (row: SprintRow, tasks: SprintTaskView[], today: string): SprintListItem => ({
  id: row.id,
  title: row.title,
  goal: row.goal,
  startDate: row.startDate,
  endDate: row.endDate,
  state: getSprintState(row, today),
  closedAt: row.closedAt?.toISOString() ?? null,
  totals: getSprintTotals(tasks),
});

/** Все спринты, поздние сверху. `today` — YYYY-MM-DD, от неё зависит состояние. */
export async function getSprintList(today: string): Promise<SprintListItem[]> {
  const rows = await listSprints();
  const links = await listSprintTasks(rows.map(({ id }) => id));
  const changes = await loadChanges(rows, links);
  return rows.map((row) => toListItem(row, toTaskViews(row, links, changes, today), today));
}

/** Страница спринта. null — спринта нет. */
export async function getSprintView(id: string, today: string): Promise<SprintView | null> {
  const sprint = await findSprint(id);
  if (!sprint) return null;
  const [links, removed] = await Promise.all([listSprintTasks([id]), listRemovedTasks(id)]);
  const tasks = toTaskViews(sprint, links, await loadChanges([sprint], links), today);
  return {
    ...toListItem(sprint, tasks, today),
    createdBy: sprint.createdBy,
    tasks,
    removed: removed.flatMap(({ removedAt, addedAt, ...row }) =>
      removedAt === null
        ? []
        : [{ ...row, addedAt: addedAt.toISOString(), removedAt: removedAt.toISOString() }],
    ),
  };
}

/**
 * Кто что делал в день спринта (ADR 0023). `day` — день из адреса; null или день не из спринта —
 * сегодня или день закрытия. null в ответе — спринта нет.
 */
export async function getSprintDayView(
  id: string,
  day: string | null,
  today: string,
): Promise<SprintDay | null> {
  const sprint = await findSprint(id);
  if (!sprint) return null;
  const date = pickSprintDay(sprint, day, today);
  const [rows, members] = await Promise.all([listSprintTaskHistory(id), listTeamMembers()]);
  const names = new Map(members.map((member) => [member.id, member.fullName]));
  const taskIds = [...new Set(rows.map(({ task }) => task.id))];
  const changes =
    taskIds.length === 0
      ? []
      : await listTaskChangesAfter(taskIds, getDayEnd(shiftIsoDate(date, -1)));

  return getSprintDay(sprint, date, today, {
    links: rows.map(({ link, task }) => ({
      taskId: task.id,
      title: task.title,
      status: task.status,
      assigneeId: task.assigneeId,
      dueDate: task.dueDate,
      addedAt: link.addedAt,
      removedAt: link.removedAt,
    })),
    changes,
    nameOf: (memberId) => names.get(memberId) ?? messages.TaskCard.history.removedMember,
  });
}

/** Остаток часов по рабочим дням (ADR 0024). null — спринта нет. */
export async function getSprintBurndownView(
  id: string,
  today: string,
): Promise<SprintBurndown | null> {
  const sprint = await findSprint(id);
  if (!sprint) return null;
  const rows = await listSprintTaskHistory(id);
  const taskIds = [...new Set(rows.map(({ task }) => task.id))];
  const changes =
    taskIds.length === 0 ? [] : await listTaskChangesAfter(taskIds, getBurndownStart(sprint));

  return getSprintBurndown(sprint, today, {
    links: rows.map(({ link, task }) => ({
      taskId: task.id,
      status: task.status,
      estimateHours: task.estimateHours,
      addedAt: link.addedAt,
      removedAt: link.removedAt,
    })),
    changes,
  });
}

/** Что можно добавить: неготовые задачи не из других открытых спринтов, важные по RICE сверху. */
export async function getSprintCandidates(today: string): Promise<SprintCandidate[]> {
  const [{ items }, planned] = await Promise.all([
    getTaskList({ status: "all", sort: "rice", today }),
    listPlannedTaskIds(),
  ]);
  const taken = new Set(planned);
  return items
    .filter(({ id, status }) => status !== "done" && !taken.has(id))
    .map(({ id, title, assigneeName, estimateHours }) => ({
      id,
      title,
      assigneeName,
      estimateHours,
    }));
}

/** Спринт для карточки задачи: открытый или последний закрытый. */
export async function getTaskSprint(taskId: string): Promise<SprintLink | null> {
  return (await findSprintOfTask(taskId)) ?? null;
}

// --- Изменения ---

type HumanEvent = Pick<AuditEventInput, "action" | "entityType" | "entityId" | "before" | "after">;

const recordHumanEvent = (tx: DbTransaction, actorMemberId: string, event: HumanEvent) =>
  recordAuditEvent({ actorType: "human", actorMemberId, ...event }, tx);

const toFields = ({ title, goal, startDate, endDate }: SprintInput): SprintInput => ({
  title,
  goal,
  startDate,
  endDate,
});

/** Даты заняты другим незакрытым спринтом. */
export type SprintOverlap = {
  status: "overlap";
  title: string;
  startDate: string;
  endDate: string;
};

/** Проверяет даты под блокировкой: пока она держится, другой спринт на них не встанет. */
async function findOverlap(
  tx: DbTransaction,
  input: SprintInput,
  exceptId: string | null,
): Promise<SprintOverlap | null> {
  const other = await findOverlappingSprint(tx, input, exceptId);
  if (!other) return null;
  const { title, startDate, endDate } = other;
  return { status: "overlap", title, startDate, endDate };
}

export type CreateSprintResult =
  { status: "created"; id: string } | SprintOverlap | { status: RoleForbidden };

/** Создаёт спринт. Вход уже проверен схемой. Только владелец. */
export async function createSprint(input: SprintInput, actor: Actor): Promise<CreateSprintResult> {
  if (!can(actor.role, "sprints.manage")) return { status: ROLE_FORBIDDEN };
  return withTransaction(async (tx) => {
    await lockSprintDates(tx);
    const overlap = await findOverlap(tx, input, null);
    if (overlap) return overlap;

    const fields = toFields(input);
    const sprint = await insertSprint(tx, { ...fields, createdById: actor.memberId });
    await recordHumanEvent(tx, actor.memberId, {
      action: "created",
      entityType: "sprint",
      entityId: sprint.id,
      before: null,
      after: fields,
    });
    return { status: "created", id: sprint.id };
  });
}

export type UpdateSprintResult =
  | { status: "updated" | "no_changes" | "not_found" | "closed" }
  | SprintOverlap
  | { status: RoleForbidden };

/** Меняет название, цель и даты, пока спринт не закрыт. Только владелец. */
export async function updateSprint(
  id: string,
  input: SprintInput,
  actor: Actor,
): Promise<UpdateSprintResult> {
  if (!can(actor.role, "sprints.manage")) return { status: ROLE_FORBIDDEN };
  return withTransaction(async (tx) => {
    await lockSprintDates(tx);
    const sprint = await lockSprint(tx, id, "update");
    if (!sprint) return { status: "not_found" };
    if (sprint.closedAt) return { status: "closed" };

    const before = toFields(sprint);
    const after = toFields(input);
    const datesChanged = before.startDate !== after.startDate || before.endDate !== after.endDate;
    if (!datesChanged && before.title === after.title && before.goal === after.goal) {
      return { status: "no_changes" };
    }
    // Прежние даты не проверяем: после seed они могут совпасть с демо-спринтом, а название править надо.
    const overlap = datesChanged ? await findOverlap(tx, input, id) : null;
    if (overlap) return overlap;

    await updateSprintFields(tx, id, after);
    await recordHumanEvent(tx, actor.memberId, {
      action: "updated",
      entityType: "sprint",
      entityId: id,
      before,
      after,
    });
    return { status: "updated" };
  });
}

export type CloseSprintResult = "closed" | "not_found" | "already_closed" | RoleForbidden;

/** Закрывает спринт навсегда. Недоделанные задачи остаются в нём. Только владелец. */
export async function closeSprint(id: string, actor: Actor): Promise<CloseSprintResult> {
  if (!can(actor.role, "sprints.manage")) return ROLE_FORBIDDEN;
  return withTransaction(async (tx) => {
    const sprint = await lockSprint(tx, id, "update");
    if (!sprint) return "not_found";
    if (sprint.closedAt) return "already_closed";

    const closedAt = await markSprintClosed(tx, id, actor.memberId);
    await recordHumanEvent(tx, actor.memberId, {
      action: "updated",
      entityType: "sprint",
      entityId: id,
      before: { closedAt: null },
      after: { closedAt: closedAt?.toISOString() ?? null },
    });
    return "closed";
  });
}

type SprintRefusal = "not_found" | "closed" | RoleForbidden;

export type AddSprintTasksResult =
  | { status: "added"; count: number }
  | { status: SprintRefusal | "task_not_found" }
  /** Пока человек выбирал, задачу закрыли или добавили в спринт. */
  | { status: "task_done" | "task_planned"; title: string };

/** Добавляет задачи: либо все, либо ни одной. Владелец и участник. */
export async function addSprintTasks(
  sprintId: string,
  taskIds: string[],
  actor: Actor,
): Promise<AddSprintTasksResult> {
  if (!can(actor.role, "sprints.plan")) return { status: ROLE_FORBIDDEN };
  const ids = [...new Set(taskIds)];
  return withTransaction(async (tx) => {
    const sprint = await lockSprint(tx, sprintId, "share");
    if (!sprint) return { status: "not_found" };
    if (sprint.closedAt) return { status: "closed" };

    const found = await lockTasks(tx, ids);
    if (ids.length === 0 || found.length !== ids.length) return { status: "task_not_found" };
    const done = found.find(({ status }) => status === "done");
    if (done) return { status: "task_done", title: done.title };
    const planned = new Set(await listPlannedTaskIds(tx, ids));
    const taken = found.find(({ id }) => planned.has(id));
    if (taken) return { status: "task_planned", title: taken.title };

    const rows = await insertSprintTasks(
      tx,
      ids.map((taskId) => ({ sprintId, taskId, addedById: actor.memberId })),
    );
    for (const { id, taskId } of rows) {
      await recordHumanEvent(tx, actor.memberId, {
        action: "created",
        entityType: "sprint_task",
        entityId: id,
        before: null,
        after: { sprintId, taskId },
      });
    }
    return { status: "added", count: rows.length };
  });
}

export type RemoveSprintTaskResult = "removed" | SprintRefusal | "task_not_found";

/** Убирает задачу из открытого спринта. Сама задача не меняется. Владелец и участник. */
export async function removeSprintTask(
  sprintId: string,
  taskId: string,
  actor: Actor,
): Promise<RemoveSprintTaskResult> {
  if (!can(actor.role, "sprints.plan")) return ROLE_FORBIDDEN;
  return withTransaction(async (tx) => {
    const sprint = await lockSprint(tx, sprintId, "share");
    if (!sprint) return "not_found";
    if (sprint.closedAt) return "closed";
    const link = await lockSprintTask(tx, sprintId, taskId);
    if (!link) return "task_not_found";

    await markSprintTaskRemoved(tx, link.id, actor.memberId);
    await recordHumanEvent(tx, actor.memberId, {
      action: "deleted",
      entityType: "sprint_task",
      entityId: link.id,
      before: { sprintId, taskId },
      after: null,
    });
    return "removed";
  });
}
