import { withTransaction, type DbExecutor, type DbTransaction } from "@/lib/db/client";
import { listEntityHistory, recordAuditEvent } from "@/modules/audit/service";
import type { AuditEventInput } from "@/modules/audit/types";
import { can, type Actor } from "@/modules/auth/permissions";
import type { CreateTaskInput, FieldErrors } from "@/modules/tasks/create-task-schema";
import {
  findTaskById,
  findTaskForUpdate,
  findTasksByIds,
  findTaskWithAssignee,
  insertTask,
  listTasksWithAssignee,
  type TaskPatch,
  updateTaskFields,
} from "@/modules/tasks/repository";
import { buildBacklog } from "@/modules/tasks/backlog";
import type { Task } from "@/modules/tasks/schema";
import { calculateRiceScore } from "@/modules/tasks/rice";
import {
  filterTasksByAssignee,
  filterTasksByStatus,
  sortTasks,
  toTaskListItem,
} from "@/modules/tasks/task-list";
import { groupTasksByStatus } from "@/modules/tasks/task-board";
import { describeTaskEvent } from "@/modules/tasks/task-history";
import { getDisplayStatus, type TaskStatus } from "@/modules/tasks/task-status";
import type {
  BacklogItem,
  TaskBoard,
  TaskCard,
  TaskList,
  TaskListSort,
  TaskListStatusFilter,
} from "@/modules/tasks/types";
import { findActiveTeamMember, listTeamMembers } from "@/modules/team/repository";
import messages from "@/messages/ru.json";

type GetTaskListInput = {
  status: TaskListStatusFilter;
  sort: TaskListSort;
  /** Сегодняшняя дата YYYY-MM-DD: от неё считается «Просрочено». */
  today: string;
  /** Только задачи этого исполнителя. Не задан или null — задачи всех. */
  assigneeId?: string | null;
};

/**
 * Список задач для экрана: статус и RICE посчитаны, фильтры и порядок применены.
 * total — сколько задач всего, без фильтров.
 * Читать задачи могут все роли (ADR 0012).
 */
export async function getTaskList({
  status,
  sort,
  today,
  assigneeId = null,
}: GetTaskListInput): Promise<TaskList> {
  const rows = await listTasksWithAssignee();
  const items = rows.map((row) => toTaskListItem(row, today));
  const filtered = filterTasksByStatus(filterTasksByAssignee(items, assigneeId), status);
  return { items: sortTasks(filtered, sort), total: items.length };
}

/**
 * Доска задач: четыре колонки по статусу в базе, внутри — в выбранном порядке.
 * total — сколько задач всего, без фильтра по исполнителю.
 * Читают все роли, как и список.
 */
export async function getTaskBoard({
  sort,
  today,
  assigneeId = null,
}: Omit<GetTaskListInput, "status">): Promise<TaskBoard> {
  const rows = await listTasksWithAssignee();
  const items = rows.map((row) => toTaskListItem(row, today));
  const filtered = filterTasksByAssignee(items, assigneeId);
  return { columns: groupTasksByStatus(sortTasks(filtered, sort)), total: items.length };
}

/**
 * Бэклог: задачи «К выполнению» по RICE, с местом в очереди и метками.
 * `executor` — транзакция, если решение по бэклогу принимается в ней же.
 * Читают все роли, как и список.
 */
export async function getBacklog(executor?: DbExecutor): Promise<BacklogItem[]> {
  return buildBacklog(await listTasksWithAssignee(executor));
}

export type AssigneeOption = { id: string; fullName: string };

/** Кого можно назначить исполнителем: участники команды по алфавиту. */
export async function getAssigneeOptions(): Promise<AssigneeOption[]> {
  const members = await listTeamMembers();
  return members.map(({ id, fullName }) => ({ id, fullName }));
}

type CreatedOrInvalid =
  { success: true; task: Task } | { success: false; fieldErrors: FieldErrors };

export type CreateTaskResult = CreatedOrInvalid | { success: false; forbidden: true };

/** Отказ по роли: проверяем до транзакции, в базу ничего не пишется. */
const FORBIDDEN = { success: false, forbidden: true } as const;

/** Поля задачи для журнала: что именно создали. */
function toAuditFields(task: Task) {
  return {
    title: task.title,
    assigneeId: task.assigneeId,
    estimateHours: task.estimateHours,
    status: task.status,
    dueDate: task.dueDate,
    riceReach: task.riceReach,
    riceImpact: task.riceImpact,
    riceConfidence: task.riceConfidence,
    riceEffort: task.riceEffort,
  };
}

/**
 * Создаёт задачу от имени человека `actor` и пишет событие «создано» в журнал.
 * Задача и событие — в одной транзакции: если журнал не записался, задачи тоже нет.
 * Вход уже проверен схемой в контроллере. Создают владелец и участник (tasks.edit).
 */
export async function createTask(input: CreateTaskInput, actor: Actor): Promise<CreateTaskResult> {
  if (!can(actor.role, "tasks.edit")) return FORBIDDEN;
  return withTransaction((tx) => createTaskInTransaction(tx, input, actor.memberId));
}

/**
 * То же внутри чужой транзакции: например, вместе со связью «задача из комнаты».
 * Права здесь не проверяются: это делает тот, кто открыл транзакцию.
 */
export async function createTaskInTransaction(
  tx: DbTransaction,
  input: CreateTaskInput,
  actorMemberId: string,
): Promise<CreatedOrInvalid> {
  if (input.assigneeId !== null) {
    const assignee = await findActiveTeamMember(tx, input.assigneeId);
    if (!assignee) {
      return {
        success: false,
        fieldErrors: { assigneeId: messages.TaskForm.errors.assigneeNotFound },
      };
    }
  }

  const task = await insertTask(tx, input);
  await recordAuditEvent(
    {
      actorType: "human",
      actorMemberId,
      action: "created",
      entityType: "task",
      entityId: task.id,
      before: null,
      after: toAuditFields(task),
    },
    tx,
  );
  return { success: true, task };
}

/**
 * Карточка задачи со статусом для экрана, разбивкой RICE и историей из журнала.
 * null — задачи нет или она удалена. `today` — YYYY-MM-DD, от неё считается «Просрочено».
 * Читают все роли, как и список.
 */
export async function getTaskCard(id: string, today: string): Promise<TaskCard | null> {
  const task = await findTaskWithAssignee(id);
  if (!task) return null;

  const [events, members] = await Promise.all([listEntityHistory("task", id), listTeamMembers()]);
  const memberNames = new Map(members.map((member) => [member.id, member.fullName]));
  const rice = {
    reach: task.riceReach,
    impact: task.riceImpact,
    confidence: task.riceConfidence,
    effort: task.riceEffort,
  };

  return {
    id: task.id,
    title: task.title,
    assigneeId: task.assigneeId,
    assigneeName: task.assigneeName,
    estimateHours: task.estimateHours,
    dueDate: task.dueDate,
    status: task.status,
    displayStatus: getDisplayStatus(task, today),
    rice: { ...rice, score: calculateRiceScore(rice) },
    history: events.map((event) => describeTaskEvent(event, memberNames)),
  };
}

/** Поля задачи, которые попадают в журнал и которые можно менять. */
type TaskFields = ReturnType<typeof toAuditFields>;

const TASK_FIELD_KEYS = [
  "title",
  "assigneeId",
  "estimateHours",
  "status",
  "dueDate",
  "riceReach",
  "riceImpact",
  "riceConfidence",
  "riceEffort",
] as const satisfies readonly (keyof TaskFields)[];

function copyField<K extends keyof TaskFields>(
  target: Partial<TaskFields>,
  source: TaskFields,
  key: K,
): void {
  target[key] = source[key];
}

/** Только поля, которые действительно поменялись: «до» и «после». */
function changedFields(before: TaskFields, after: TaskFields) {
  const changedBefore: Partial<TaskFields> = {};
  const changedAfter: Partial<TaskFields> = {};
  for (const key of TASK_FIELD_KEYS) {
    if (before[key] === after[key]) continue;
    copyField(changedBefore, before, key);
    copyField(changedAfter, after, key);
  }
  return { before: changedBefore, after: changedAfter };
}

export type UpdateTaskResult =
  | { success: true }
  | { success: false; notFound: true }
  | { success: false; fieldErrors: FieldErrors }
  | { success: false; formError: string }
  | { success: false; forbidden: true };

/**
 * Меняет задачу и пишет событие «изменено» в журнал — в одной транзакции.
 * Если ничего не поменялось, это ошибка: в базу ничего не пишется.
 * Меняют владелец и участник (tasks.edit).
 */
async function applyTaskChanges(
  id: string,
  patch: TaskPatch,
  actor: Actor,
): Promise<UpdateTaskResult> {
  if (!can(actor.role, "tasks.edit")) return FORBIDDEN;
  return withTransaction((tx) =>
    changeTaskInTransaction(tx, id, patch, { actorType: "human", actorMemberId: actor.memberId }),
  );
}

type TaskActor = Pick<AuditEventInput, "actorType" | "actorMemberId" | "agentId">;

async function changeTaskInTransaction(
  tx: DbTransaction,
  id: string,
  patch: TaskPatch,
  actor: TaskActor,
): Promise<UpdateTaskResult> {
  const task = await findTaskForUpdate(tx, id);
  if (!task) return { success: false, notFound: true };

  const current = toAuditFields(task);
  const changes = changedFields(current, { ...current, ...patch });
  if (Object.keys(changes.after).length === 0) {
    return { success: false, formError: messages.TaskCard.edit.noChanges };
  }

  // Нового исполнителя проверяем. Прежнего — нет: его могли удалить из команды позже.
  const newAssigneeId = changes.after.assigneeId;
  if (newAssigneeId && !(await findActiveTeamMember(tx, newAssigneeId))) {
    return {
      success: false,
      fieldErrors: { assigneeId: messages.TaskForm.errors.assigneeNotFound },
    };
  }

  await updateTaskFields(tx, id, changes.after);
  await recordAuditEvent(
    {
      ...actor,
      action: "updated",
      entityType: "task",
      entityId: id,
      before: changes.before,
      after: changes.after,
    },
    tx,
  );
  return { success: true };
}

/** Сохраняет форму редактирования: все поля задачи. Вход уже проверен схемой в контроллере. */
export async function updateTask(
  id: string,
  input: CreateTaskInput,
  actor: Actor,
): Promise<UpdateTaskResult> {
  return applyTaskChanges(id, input, actor);
}

/** Быстрая смена статуса на карточке. */
export async function changeTaskStatus(
  id: string,
  status: TaskStatus,
  actor: Actor,
): Promise<UpdateTaskResult> {
  return applyTaskChanges(id, { status }, actor);
}

/**
 * Текущий срок задачи: от него зависит проверка формы (прежний срок в прошлом можно оставить).
 * undefined — задачи нет.
 */
export async function getTaskDueDate(id: string): Promise<string | null | undefined> {
  const task = await findTaskById(id);
  return task ? task.dueDate : undefined;
}

/**
 * Переназначает задачу по предложению ассистента, которое подтвердил человек `confirmedBy`.
 * В журнале автор — ассистент (и агент, который это предложил), рядом имя подтвердившего. Работает внутри чужой транзакции:
 * задача, статус предложения и журнал сохраняются вместе или не сохраняются.
 */
export async function reassignTask(
  tx: DbTransaction,
  id: string,
  assigneeId: string,
  confirmedBy: string,
  agentId: string | null,
): Promise<UpdateTaskResult> {
  return changeTaskInTransaction(
    tx,
    id,
    { assigneeId },
    { actorType: "assistant", actorMemberId: confirmedBy, agentId },
  );
}

/** Названия задач по id. Удалённых в ответе нет: ссылаться на них нельзя. */
export async function getTaskTitles(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  return new Map((await findTasksByIds(ids)).map((task) => [task.id, task.title]));
}

/** То же для «поднять приоритет»: меняет влияние в RICE, порядок в бэклоге пересчитается сам. */
export async function raiseTaskPriority(
  tx: DbTransaction,
  id: string,
  impact: number,
  confirmedBy: string,
  agentId: string | null,
): Promise<UpdateTaskResult> {
  return changeTaskInTransaction(
    tx,
    id,
    { riceImpact: impact },
    { actorType: "assistant", actorMemberId: confirmedBy, agentId },
  );
}
