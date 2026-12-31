import { getDb, type DbExecutor } from "@/lib/db/client";
import type { AgentActivity, AgentHistoryFilter } from "@/modules/agents/types";
import { diffChanges } from "@/modules/audit/changes";
import {
  insertAuditEvent,
  selectAgentActivity,
  selectAgentHistory,
  selectAuditEventsForEntity,
  selectAuditEventsSince,
  selectChangesAfter,
  selectRecentAuditEvents,
  selectRuns,
  selectRunStats,
  selectStatusChanges,
} from "@/modules/audit/repository";
import type { AuditLogRow } from "@/modules/audit/schema";
import type { AuditEvent, AuditEventInput, StatusChange } from "@/modules/audit/types";

export const DEFAULT_RECENT_LIMIT = 20;
export const MAX_RECENT_LIMIT = 100;

/** Сколько последних событий показываем в истории агента. */
export const AGENT_HISTORY_LIMIT = 50;

/** Сколько последних запусков показываем в истории AI-сервиса. */
export const RUN_HISTORY_LIMIT = 50;

/** Проверяет, что «до» и «после» подходят к действию. Бросает ошибку с понятным текстом. */
function assertChangesMatchAction(input: AuditEventInput): void {
  const { action, before, after } = input;
  if (action === "created" && (before !== null || after === null)) {
    throw new Error("Событие «создано»: «до» должно быть пустым, «после» — заполненным");
  }
  if (action === "run" && (before !== null || after === null)) {
    throw new Error("Событие «запущено»: «до» должно быть пустым, «после» — заполненным");
  }
  if (action === "deleted" && (before === null || after !== null)) {
    throw new Error("Событие «удалено»: «до» должно быть заполненным, «после» — пустым");
  }
  if (action === "updated" && (before === null || after === null)) {
    throw new Error("Событие «изменено»: нужны и «до», и «после»");
  }
}

/**
 * Записывает событие в журнал. Для «изменено» хранит только поля, которые действительно изменились;
 * если не изменилось ничего — это ошибка, а не пустая запись.
 * `executor` — транзакция, если событие пишется вместе с самим изменением (всё или ничего).
 */
export async function recordAuditEvent(
  input: AuditEventInput,
  executor?: DbExecutor,
): Promise<AuditLogRow> {
  assertChangesMatchAction(input);
  const { before, after } = diffChanges(input.before, input.after);
  if (input.action === "updated" && Object.keys(after ?? {}).length === 0) {
    throw new Error("Событие «изменено» без изменений: записывать нечего");
  }
  return insertAuditEvent(executor ?? getDb(), { ...input, before, after });
}

/** Последние события журнала, новые сверху. `limit` — от 1 до 100. */
export async function listRecentAuditEvents(
  limit: number = DEFAULT_RECENT_LIMIT,
  executor?: DbExecutor,
): Promise<AuditEvent[]> {
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_RECENT_LIMIT) {
    throw new Error(`Сколько событий показать: целое число от 1 до ${MAX_RECENT_LIMIT}`);
  }
  return selectRecentAuditEvents(executor ?? getDb(), limit);
}

/** История одной записи: все её события, новые сверху. */
export async function listEntityHistory(
  entityType: AuditLogRow["entityType"],
  entityId: string,
  executor?: DbExecutor,
): Promise<AuditEvent[]> {
  return selectAuditEventsForEntity(executor ?? getDb(), entityType, entityId);
}

/** События за период, например «все изменения задач за неделю», новые сверху. */
export async function listAuditEventsSince(
  entityType: AuditLogRow["entityType"],
  since: Date,
  executor?: DbExecutor,
): Promise<AuditEvent[]> {
  return selectAuditEventsSince(executor ?? getDb(), entityType, since);
}

/** Все смены статусов задач, старые сверху. По ним считается темп команды (ADR 0018). */
export async function listTaskStatusChanges(): Promise<StatusChange[]> {
  return selectStatusChanges(getDb(), "task");
}

/** Правки этих задач позже `after`. По ним видно, какой задача была в тот момент (ADR 0022). */
export async function listTaskChangesAfter(
  taskIds: string[],
  after: Date,
): Promise<Pick<AuditLogRow, "entityId" | "createdAt" | "before">[]> {
  return selectChangesAfter(getDb(), "task", taskIds, after);
}

export type RunStats = { runs: number; lastRunAt: Date | null };

/** Счётчики запусков AI-сервисов по id. Сервиса без запусков в ответе нет. */
export async function listAiServiceRunStats(): Promise<Map<string, RunStats>> {
  const rows = await selectRunStats(getDb(), "ai_service");
  return new Map(rows.map(({ entityId, ...stats }) => [entityId, stats]));
}

/** Последние запуски AI-сервиса, новые сверху. */
export async function listAiServiceRuns(serviceId: string): Promise<AuditEvent[]> {
  return selectRuns(getDb(), "ai_service", serviceId, RUN_HISTORY_LIMIT);
}

/** Последние события агента по фильтру, новые сверху. */
export async function listAgentHistory(
  agentId: string,
  filter: AgentHistoryFilter,
): Promise<AuditEvent[]> {
  return selectAgentHistory(getDb(), agentId, filter, AGENT_HISTORY_LIMIT);
}

/** Активность агентов по id. Агента, который ещё ничего не сделал, в ответе нет. */
export async function listAgentActivity(since: Date): Promise<Map<string, AgentActivity>> {
  const rows = await selectAgentActivity(getDb(), since);
  return new Map(
    rows.flatMap(({ agentId, ...activity }) => (agentId ? [[agentId, activity]] : [])),
  );
}
