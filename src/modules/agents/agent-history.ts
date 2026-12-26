import type { AuditEvent } from "@/modules/audit/types";
import {
  describeTaskEvent,
  type HistoryChange,
  type MemberNames,
} from "@/modules/tasks/task-history";

// Чистые функции: событие журнала → строка истории агента. Без базы.

type HistoryItemBase = {
  id: string;
  /** Кто подтвердил действие агента или сменил его статус. */
  actorName: string;
  /** Время в ISO, чтобы его можно было отдать и в браузер. */
  createdAt: string;
};

export type AgentActionItem = HistoryItemBase & {
  kind: "action";
  action: AuditEvent["action"];
  /** null — задачу удалили: ссылки нет. */
  task: { id: string; title: string } | null;
  changes: HistoryChange[];
};

export type AgentStatusItem = HistoryItemBase & { kind: "status"; status: "active" | "paused" };

export type AgentHistoryItem = AgentActionItem | AgentStatusItem;

/** Событие с агентом — его действие; событие над самим агентом — пауза или включение. */
export function describeAgentEvent(
  event: AuditEvent,
  memberNames: MemberNames,
  taskTitles: ReadonlyMap<string, string>,
): AgentHistoryItem {
  if (event.entityType === "agent") {
    return {
      kind: "status",
      id: event.id,
      actorName: event.actorName,
      createdAt: event.createdAt.toISOString(),
      status: event.after?.status === "paused" ? "paused" : "active",
    };
  }
  const { id, actorName, createdAt, action, changes } = describeTaskEvent(event, memberNames);
  const title = taskTitles.get(event.entityId);
  const task = title === undefined ? null : { id: event.entityId, title };
  return { kind: "action", id, actorName, createdAt, action, task, changes };
}
