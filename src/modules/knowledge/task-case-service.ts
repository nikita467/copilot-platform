import { withTransaction } from "@/lib/db/client";
import { can, type Actor } from "@/modules/auth/permissions";
import type { CaseInput } from "@/modules/knowledge/anomaly-case-service";
import { listTaskCases } from "@/modules/knowledge/repository";
import {
  addLinkInTransaction,
  createKnowledgeEntryInTransaction,
} from "@/modules/knowledge/service";
import type { TaskCaseView } from "@/modules/knowledge/task-case";
import { findTaskForUpdate } from "@/modules/tasks/repository";

// Разбор закрытой задачи (ADR 0025): обычная запись «Разбор», которая «Основана на» задаче.

/** Разборы задачи, старые сверху. Обычно один, но такую связь можно добавить и вручную. */
export async function getTaskCases(taskId: string): Promise<TaskCaseView[]> {
  return listTaskCases(taskId);
}

/** exists — разбор уже есть; not_done — задача ещё не закрыта. */
export type CreateTaskCaseResult =
  { status: "created"; id: string } | { status: "exists" | "not_done" | "not_found" | "forbidden" };

/**
 * Сохраняет разбор задачи от имени человека: запись, связь и события журнала — вместе или никак.
 * Задача заблокирована: второй такой же запрос дождётся нас и увидит готовый разбор.
 */
export async function createTaskCase(
  taskId: string,
  input: CaseInput,
  { memberId, role }: Actor,
): Promise<CreateTaskCaseResult> {
  if (!can(role, "knowledge.edit")) return { status: "forbidden" };
  return withTransaction(async (tx) => {
    const task = await findTaskForUpdate(tx, taskId);
    if (!task) return { status: "not_found" };
    if (task.status !== "done") return { status: "not_done" };
    if ((await listTaskCases(taskId, tx)).length > 0) return { status: "exists" };

    const { id } = await createKnowledgeEntryInTransaction(tx, input, memberId);
    const target = { kind: "task", id: taskId } as const;
    await addLinkInTransaction(tx, id, { type: "based_on", target }, memberId);
    return { status: "created", id };
  });
}
