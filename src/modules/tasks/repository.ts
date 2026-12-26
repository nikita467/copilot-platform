import { and, asc, desc, eq, ilike, inArray, isNull } from "drizzle-orm";

import { getDb, type DbExecutor, type DbTransaction } from "@/lib/db/client";
import { tasks, type NewTask, type Task } from "@/modules/tasks/schema";
import { teamMembers } from "@/modules/team/schema";

// Запросы к таблице tasks — только здесь. Записи с deleted_at считаются удалёнными и не возвращаются.

/** Все задачи, новые сверху. */
export async function listTasks(): Promise<Task[]> {
  return getDb().select().from(tasks).where(isNull(tasks.deletedAt)).orderBy(desc(tasks.createdAt));
}

export type TaskWithAssignee = Task & { assigneeName: string | null };

/** Задачи с именем исполнителя. Исполнителя может не быть, тогда имя — null. */
export async function listTasksWithAssignee(
  executor: DbExecutor = getDb(),
): Promise<TaskWithAssignee[]> {
  const rows = await executor
    .select({ task: tasks, assigneeName: teamMembers.fullName })
    .from(tasks)
    .leftJoin(teamMembers, eq(tasks.assigneeId, teamMembers.id))
    .where(isNull(tasks.deletedAt));
  return rows.map(({ task, assigneeName }) => ({ ...task, assigneeName }));
}

/**
 * Задачи, в названии которых есть шаблон, без учёта регистра. `pattern` — готовый шаблон ILIKE
 * (см. toContainsPattern); он уходит в базу параметром, а не вклеивается в текст запроса.
 */
export async function searchTasksByTitle(
  pattern: string,
  limit: number,
): Promise<TaskWithAssignee[]> {
  const rows = await getDb()
    .select({ task: tasks, assigneeName: teamMembers.fullName })
    .from(tasks)
    .leftJoin(teamMembers, eq(tasks.assigneeId, teamMembers.id))
    .where(and(ilike(tasks.title, pattern), isNull(tasks.deletedAt)))
    .orderBy(asc(tasks.title))
    .limit(limit);
  return rows.map(({ task, assigneeName }) => ({ ...task, assigneeName }));
}

export async function findTaskById(id: string): Promise<Task | undefined> {
  const [task] = await getDb()
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, id), isNull(tasks.deletedAt)))
    .limit(1);
  return task;
}

/** Вставляет задачу и возвращает её вместе с id и временем, которые поставила база. */
export async function insertTask(executor: DbExecutor, row: NewTask): Promise<Task> {
  const [inserted] = await executor.insert(tasks).values(row).returning();
  return inserted;
}

/** Одна задача с именем исполнителя. Удалённая (deleted_at) не находится. */
export async function findTaskWithAssignee(id: string): Promise<TaskWithAssignee | undefined> {
  const [row] = await getDb()
    .select({ task: tasks, assigneeName: teamMembers.fullName })
    .from(tasks)
    .leftJoin(teamMembers, eq(tasks.assigneeId, teamMembers.id))
    .where(and(eq(tasks.id, id), isNull(tasks.deletedAt)))
    .limit(1);
  return row && { ...row.task, assigneeName: row.assigneeName };
}

/**
 * Задача для изменения, внутри транзакции. Строка блокируется до конца транзакции,
 * чтобы два одновременных изменения не затёрли друг друга. Удалённая задача не находится.
 */
export async function findTaskForUpdate(tx: DbTransaction, id: string): Promise<Task | undefined> {
  const [task] = await tx
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, id), isNull(tasks.deletedAt)))
    .limit(1)
    .for("update");
  return task;
}

/** Поля задачи, которые можно менять. id, время и пометку «удалено» отсюда не поменять. */
export type TaskPatch = Partial<
  Pick<
    NewTask,
    | "title"
    | "assigneeId"
    | "estimateHours"
    | "dueDate"
    | "status"
    | "riceReach"
    | "riceImpact"
    | "riceConfidence"
    | "riceEffort"
  >
>;

/** Меняет только переданные поля. updated_at обновляется сам. */
export async function updateTaskFields(
  tx: DbTransaction,
  id: string,
  patch: TaskPatch,
): Promise<void> {
  await tx.update(tasks).set(patch).where(eq(tasks.id, id));
}

/** Задачи по списку id. Удалённых в ответе нет. */
export async function findTasksByIds(ids: string[]): Promise<Task[]> {
  return getDb()
    .select()
    .from(tasks)
    .where(and(inArray(tasks.id, ids), isNull(tasks.deletedAt)));
}
