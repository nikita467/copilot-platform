import type { DbTransaction } from "@/lib/db/client";
import type { AgentKey } from "@/modules/agents/types";
import type { AssistantSuggestion } from "@/modules/assistant/types";
import { findPriorityStaleReason, findStaleReason } from "@/modules/proposals/find-stale-reason";
import {
  raisePriorityPayloadSchema,
  reassignPayloadSchema,
  type ProposalPayload,
} from "@/modules/proposals/schema";
import type { ProposalAction, StaleReason } from "@/modules/proposals/types";
import { raiseTaskPriority, reassignTask, type UpdateTaskResult } from "@/modules/tasks/service";

// Чем один тип предложения отличается от другого. Блокировка, повтор, отказ и журнал
// у всех общие — они в service.ts.

type ActionContext = { taskId: string; memberId: string; agentId: string | null };

type ActionHandler = {
  /** Какой агент отвечает за этот тип предложений. */
  agentKey: AgentKey;
  /** Проверяет данные из базы и говорит, можно ли ещё выполнить действие. null — можно. */
  findStaleReason(tx: DbTransaction, taskId: string, payload: unknown): Promise<StaleReason | null>;
  /** Выполняет действие через сервис задач. */
  execute(tx: DbTransaction, payload: unknown, context: ActionContext): Promise<UpdateTaskResult>;
};

export const ACTION_HANDLERS: Record<ProposalAction, ActionHandler> = {
  reassign_task: {
    agentKey: "load_planner",
    findStaleReason: (tx, taskId, payload) =>
      findStaleReason(tx, taskId, reassignPayloadSchema.parse(payload)),
    execute(tx, payload, { taskId, memberId, agentId }) {
      const { toMemberId } = reassignPayloadSchema.parse(payload);
      return reassignTask(tx, taskId, toMemberId, memberId, agentId);
    },
  },
  raise_priority: {
    agentKey: "metrics_analyst",
    findStaleReason: (tx, taskId, payload) =>
      findPriorityStaleReason(tx, taskId, raisePriorityPayloadSchema.parse(payload)),
    execute(tx, payload, { taskId, memberId, agentId }) {
      const { toImpact } = raisePriorityPayloadSchema.parse(payload);
      return raiseTaskPriority(tx, taskId, toImpact, memberId, agentId);
    },
  },
};

/** Данные действия из предложения ассистента. */
export function toPayload(suggestion: AssistantSuggestion): ProposalPayload {
  return suggestion.kind === "reassign_task"
    ? { fromMemberId: suggestion.fromMemberId, toMemberId: suggestion.toMemberId }
    : { fromImpact: suggestion.fromImpact, toImpact: suggestion.toImpact };
}

/** Сравниваем по полям, а не как текст: база может вернуть поля в другом порядке. */
export function isSamePayload(a: ProposalPayload, b: ProposalPayload): boolean {
  const other = new Map<string, unknown>(Object.entries(b));
  const fields = Object.entries(a);
  return fields.length === other.size && fields.every(([key, value]) => other.get(key) === value);
}
