import type { DbTransaction } from "@/lib/db/client";
import type { RaisePriorityPayload, ReassignPayload } from "@/modules/proposals/schema";
import type { StaleReason } from "@/modules/proposals/types";
import { findTaskForUpdate } from "@/modules/tasks/repository";
import { isOverloaded } from "@/modules/team/load";
import { findActiveTeamMember } from "@/modules/team/repository";
import { getTeamLoad } from "@/modules/team/service";

/**
 * Всё ли по-прежнему так, как было, когда ассистент предложил переназначить задачу?
 * null — да, можно выполнять. Задача блокируется до конца транзакции:
 * между проверкой и выполнением её никто не изменит.
 */
export async function findStaleReason(
  tx: DbTransaction,
  taskId: string,
  { fromMemberId, toMemberId }: ReassignPayload,
): Promise<StaleReason | null> {
  const task = await findTaskForUpdate(tx, taskId);
  if (!task) return "task_deleted";
  if (task.assigneeId !== fromMemberId) return "assignee_changed";
  if (task.status !== "todo") return "task_started";
  if (!(await findActiveTeamMember(tx, toMemberId))) return "assignee_unavailable";

  const load = await getTeamLoad(tx);
  const from = load.find((member) => member.id === fromMemberId);
  const to = load.find((member) => member.id === toMemberId);
  if (!from || !isOverloaded(from)) return "overload_resolved";
  if (!to) return "assignee_unavailable";

  // Норма 0 часов: любая задача для такого человека лишняя.
  if (to.capacityHours <= 0) return "would_overload";
  const busyHours = to.busyHours + (task.estimateHours ?? 0);
  return isOverloaded({ busyHours, capacityHours: to.capacityHours }) ? "would_overload" : null;
}

/** То же для «поднять приоритет»: задачу не начали, и влияние никто не поменял. */
export async function findPriorityStaleReason(
  tx: DbTransaction,
  taskId: string,
  { fromImpact }: RaisePriorityPayload,
): Promise<StaleReason | null> {
  const task = await findTaskForUpdate(tx, taskId);
  if (!task) return "task_deleted";
  if (task.status !== "todo") return "task_started";
  return task.riceImpact === fromImpact ? null : "priority_changed";
}
