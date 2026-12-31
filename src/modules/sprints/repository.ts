import { and, asc, desc, eq, gte, inArray, isNull, lte, ne, sql } from "drizzle-orm";

import { getDb, type DbExecutor, type DbTransaction } from "@/lib/db/client";
import {
  sprints,
  sprintTasks,
  type NewSprintRow,
  type NewSprintTaskRow,
  type SprintRow,
  type SprintTaskRow,
} from "@/modules/sprints/schema";
import type { SprintLink } from "@/modules/sprints/types";
import { tasks, type Task } from "@/modules/tasks/schema";
import { teamMembers } from "@/modules/team/schema";

// Запросы к спринтам — только здесь. Записи с deleted_at не возвращаются.

const alive = isNull(sprints.deletedAt);
const inSprint = and(isNull(sprintTasks.removedAt), isNull(sprintTasks.deletedAt));

/** Спринты, поздние сверху. */
export async function listSprints(): Promise<SprintRow[]> {
  return getDb()
    .select()
    .from(sprints)
    .where(alive)
    .orderBy(desc(sprints.startDate), desc(sprints.id));
}

export async function findSprint(
  id: string,
): Promise<(SprintRow & { createdBy: string }) | undefined> {
  const [row] = await getDb()
    .select({ sprint: sprints, createdBy: teamMembers.fullName })
    .from(sprints)
    .innerJoin(teamMembers, eq(sprints.createdById, teamMembers.id))
    .where(and(eq(sprints.id, id), alive))
    .limit(1);
  return row && { ...row.sprint, createdBy: row.createdBy };
}

export type SprintTaskWithTask = { link: SprintTaskRow; task: Task; assigneeName: string | null };

/** Задачи, которые сейчас в спринтах, в порядке добавления. Удалённых задач здесь нет. */
export async function listSprintTasks(sprintIds: string[]): Promise<SprintTaskWithTask[]> {
  return getDb()
    .select({ link: sprintTasks, task: tasks, assigneeName: teamMembers.fullName })
    .from(sprintTasks)
    .innerJoin(tasks, eq(sprintTasks.taskId, tasks.id))
    .leftJoin(teamMembers, eq(tasks.assigneeId, teamMembers.id))
    .where(and(inArray(sprintTasks.sprintId, sprintIds), inSprint, isNull(tasks.deletedAt)))
    .orderBy(asc(sprintTasks.addedAt), asc(tasks.title));
}

/** Все задачи спринта вместе с убранными: по ним видно, что было в нём в любой день. */
export async function listSprintTaskHistory(
  sprintId: string,
): Promise<{ link: SprintTaskRow; task: Task }[]> {
  return getDb()
    .select({ link: sprintTasks, task: tasks })
    .from(sprintTasks)
    .innerJoin(tasks, eq(sprintTasks.taskId, tasks.id))
    .where(
      and(
        eq(sprintTasks.sprintId, sprintId),
        isNull(sprintTasks.deletedAt),
        isNull(tasks.deletedAt),
      ),
    );
}

export type RemovedTaskRow = {
  id: string;
  taskId: string;
  title: string;
  addedAt: Date;
  removedAt: Date | null;
  removedBy: string;
};

/** Задачи, которые убрали из спринта, последние сверху. */
export async function listRemovedTasks(sprintId: string): Promise<RemovedTaskRow[]> {
  return (
    getDb()
      .select({
        id: sprintTasks.id,
        taskId: sprintTasks.taskId,
        title: tasks.title,
        addedAt: sprintTasks.addedAt,
        removedAt: sprintTasks.removedAt,
        removedBy: teamMembers.fullName,
      })
      .from(sprintTasks)
      .innerJoin(tasks, eq(sprintTasks.taskId, tasks.id))
      // Есть только у убранных: связь с тем, кто убрал, отсекает остальных.
      .innerJoin(teamMembers, eq(sprintTasks.removedById, teamMembers.id))
      .where(
        and(
          eq(sprintTasks.sprintId, sprintId),
          isNull(sprintTasks.deletedAt),
          isNull(tasks.deletedAt),
        ),
      )
      .orderBy(desc(sprintTasks.removedAt), desc(sprintTasks.id))
  );
}

/** Какие из задач уже стоят в незакрытых спринтах. Без списка — все такие задачи. */
export async function listPlannedTaskIds(
  executor: DbExecutor = getDb(),
  taskIds?: string[],
): Promise<string[]> {
  const rows = await executor
    .select({ taskId: sprintTasks.taskId })
    .from(sprintTasks)
    .innerJoin(sprints, eq(sprintTasks.sprintId, sprints.id))
    .where(
      and(
        inSprint,
        alive,
        isNull(sprints.closedAt),
        taskIds && inArray(sprintTasks.taskId, taskIds),
      ),
    );
  return rows.map(({ taskId }) => taskId);
}

/** Спринт задачи: незакрытый, а если такого нет — последний закрытый. */
export async function findSprintOfTask(taskId: string): Promise<SprintLink | undefined> {
  const [row] = await getDb()
    .select({ id: sprints.id, title: sprints.title })
    .from(sprintTasks)
    .innerJoin(sprints, eq(sprintTasks.sprintId, sprints.id))
    .where(and(eq(sprintTasks.taskId, taskId), inSprint, alive))
    .orderBy(sql`${sprints.closedAt} is null desc`, desc(sprints.startDate))
    .limit(1);
  return row;
}

/** Спринт для изменения. update — правка и закрытие, share — задачи: друг другу они не мешают. */
export async function lockSprint(
  tx: DbTransaction,
  id: string,
  mode: "update" | "share",
): Promise<SprintRow | undefined> {
  const [row] = await tx
    .select()
    .from(sprints)
    .where(and(eq(sprints.id, id), alive))
    .limit(1)
    .for(mode);
  return row;
}

/** До конца транзакции даты спринтов меняет только она: иначе два спринта встали бы на одни дни. */
export async function lockSprintDates(tx: DbTransaction): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('sprints.dates'))`);
}

/** Незакрытый спринт, у которого есть общий день с этим промежутком. */
export async function findOverlappingSprint(
  tx: DbTransaction,
  { startDate, endDate }: { startDate: string; endDate: string },
  exceptId: string | null,
): Promise<SprintRow | undefined> {
  const [row] = await tx
    .select()
    .from(sprints)
    .where(
      and(
        alive,
        isNull(sprints.closedAt),
        lte(sprints.startDate, endDate),
        gte(sprints.endDate, startDate),
        exceptId === null ? undefined : ne(sprints.id, exceptId),
      ),
    )
    .orderBy(asc(sprints.startDate))
    .limit(1);
  return row;
}

export async function insertSprint(tx: DbTransaction, row: NewSprintRow): Promise<SprintRow> {
  const [inserted] = await tx.insert(sprints).values(row).returning();
  return inserted;
}

export type SprintPatch = Partial<Pick<NewSprintRow, "title" | "goal" | "startDate" | "endDate">>;

export async function updateSprintFields(
  tx: DbTransaction,
  id: string,
  patch: SprintPatch,
): Promise<void> {
  await tx.update(sprints).set(patch).where(eq(sprints.id, id));
}

/** Закрывает спринт. Время ставит база, как и в журнале: по нему ищут изменения после закрытия. */
export async function markSprintClosed(
  tx: DbTransaction,
  id: string,
  closedById: string,
): Promise<Date | null> {
  const [row] = await tx
    .update(sprints)
    .set({ closedAt: sql`now()`, closedById })
    .where(eq(sprints.id, id))
    .returning({ closedAt: sprints.closedAt });
  return row.closedAt;
}

/**
 * Задачи для добавления, заблокированные до конца транзакции. Порядок по id один у всех:
 * два одновременных добавления ждут друг друга, а не блокируют взаимно.
 */
export async function lockTasks(tx: DbTransaction, ids: string[]): Promise<Task[]> {
  return tx
    .select()
    .from(tasks)
    .where(and(inArray(tasks.id, ids), isNull(tasks.deletedAt)))
    .orderBy(asc(tasks.id))
    .for("update");
}

export async function insertSprintTasks(
  tx: DbTransaction,
  rows: NewSprintTaskRow[],
): Promise<SprintTaskRow[]> {
  return tx.insert(sprintTasks).values(rows).returning();
}

/** Задача, которая сейчас в спринте, заблокированная для изменения. */
export async function lockSprintTask(
  tx: DbTransaction,
  sprintId: string,
  taskId: string,
): Promise<SprintTaskRow | undefined> {
  const [row] = await tx
    .select()
    .from(sprintTasks)
    .where(and(eq(sprintTasks.sprintId, sprintId), eq(sprintTasks.taskId, taskId), inSprint))
    .limit(1)
    .for("update");
  return row;
}

export async function markSprintTaskRemoved(
  tx: DbTransaction,
  id: string,
  removedById: string,
): Promise<void> {
  // Время базы, как и у added_at. now() — начало транзакции: она могла начаться чуть раньше добавления.
  await tx
    .update(sprintTasks)
    .set({ removedAt: sql`greatest(now(), ${sprintTasks.addedAt})`, removedById })
    .where(eq(sprintTasks.id, id));
}
