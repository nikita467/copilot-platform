import { and, asc, count, desc, eq, gt, gte, inArray, isNotNull, max, or, sql } from "drizzle-orm";

import type { DbExecutor } from "@/lib/db/client";
import type { AgentActivity, AgentHistoryFilter } from "@/modules/agents/types";
import { auditLog, type AuditLogRow, type NewAuditLogRow } from "@/modules/audit/schema";
import type { AuditEvent, StatusChange } from "@/modules/audit/types";
import { teamMembers } from "@/modules/team/schema";

// Запросы к audit_log — только здесь. Журнал только пополняется: функций изменения и удаления нет.

export async function insertAuditEvent(
  executor: DbExecutor,
  row: NewAuditLogRow,
): Promise<AuditLogRow> {
  const [inserted] = await executor.insert(auditLog).values(row).returning();
  return inserted;
}

/** Сколько раз и когда в последний раз запускали каждую запись типа. Без запусков — нет в ответе. */
export async function selectRunStats(
  executor: DbExecutor,
  entityType: AuditLogRow["entityType"],
): Promise<{ entityId: string; runs: number; lastRunAt: Date | null }[]> {
  return executor
    .select({
      entityId: auditLog.entityId,
      runs: count(),
      lastRunAt: max(auditLog.createdAt),
    })
    .from(auditLog)
    .where(and(eq(auditLog.entityType, entityType), eq(auditLog.action, "run")))
    .groupBy(auditLog.entityId);
}

/** Последние запуски одной записи, новые сверху, с именем человека. */
export async function selectRuns(
  executor: DbExecutor,
  entityType: AuditLogRow["entityType"],
  entityId: string,
  limit: number,
): Promise<AuditEvent[]> {
  const rows = await executor
    .select({ event: auditLog, actorName: teamMembers.fullName })
    .from(auditLog)
    .innerJoin(teamMembers, eq(auditLog.actorMemberId, teamMembers.id))
    .where(
      and(
        eq(auditLog.entityType, entityType),
        eq(auditLog.entityId, entityId),
        eq(auditLog.action, "run"),
      ),
    )
    .orderBy(desc(auditLog.createdAt), desc(auditLog.id))
    .limit(limit);
  return rows.map(({ event, actorName }) => ({ ...event, actorName }));
}

/** Последние события, новые сверху, с именем человека. */
export async function selectRecentAuditEvents(
  executor: DbExecutor,
  limit: number,
): Promise<AuditEvent[]> {
  const rows = await executor
    .select({ event: auditLog, actorName: teamMembers.fullName })
    .from(auditLog)
    .innerJoin(teamMembers, eq(auditLog.actorMemberId, teamMembers.id))
    // id — на случай одинакового времени, чтобы порядок не прыгал.
    .orderBy(desc(auditLog.createdAt), desc(auditLog.id))
    .limit(limit);
  return rows.map(({ event, actorName }) => ({ ...event, actorName }));
}

/** События одной записи (например, одной задачи), новые сверху, с именем человека. */
export async function selectAuditEventsForEntity(
  executor: DbExecutor,
  entityType: AuditLogRow["entityType"],
  entityId: string,
): Promise<AuditEvent[]> {
  const rows = await executor
    .select({ event: auditLog, actorName: teamMembers.fullName })
    .from(auditLog)
    .innerJoin(teamMembers, eq(auditLog.actorMemberId, teamMembers.id))
    .where(and(eq(auditLog.entityType, entityType), eq(auditLog.entityId, entityId)))
    .orderBy(desc(auditLog.createdAt), desc(auditLog.id));
  return rows.map(({ event, actorName }) => ({ ...event, actorName }));
}

/** События записей одного типа начиная с `since` (включительно), новые сверху. */
export async function selectAuditEventsSince(
  executor: DbExecutor,
  entityType: AuditLogRow["entityType"],
  since: Date,
): Promise<AuditEvent[]> {
  const rows = await executor
    .select({ event: auditLog, actorName: teamMembers.fullName })
    .from(auditLog)
    .innerJoin(teamMembers, eq(auditLog.actorMemberId, teamMembers.id))
    .where(and(eq(auditLog.entityType, entityType), gte(auditLog.createdAt, since)))
    .orderBy(desc(auditLog.createdAt), desc(auditLog.id));
  return rows.map(({ event, actorName }) => ({ ...event, actorName }));
}

/** Изменения этих записей позже `after`: что было до каждого из них. */
export async function selectChangesAfter(
  executor: DbExecutor,
  entityType: AuditLogRow["entityType"],
  entityIds: string[],
  after: Date,
): Promise<Pick<AuditLogRow, "entityId" | "createdAt" | "before">[]> {
  return executor
    .select({
      entityId: auditLog.entityId,
      createdAt: auditLog.createdAt,
      before: auditLog.before,
    })
    .from(auditLog)
    .where(
      and(
        eq(auditLog.entityType, entityType),
        inArray(auditLog.entityId, entityIds),
        eq(auditLog.action, "updated"),
        gt(auditLog.createdAt, after),
      ),
    );
}

/** Все смены статуса записей одного типа, старые сверху: событие с полем status в «после». */
export async function selectStatusChanges(
  executor: DbExecutor,
  entityType: AuditLogRow["entityType"],
): Promise<StatusChange[]> {
  const status = sql<string>`${auditLog.after}->>'status'`;
  return executor
    .select({ entityId: auditLog.entityId, status, at: auditLog.createdAt })
    .from(auditLog)
    .where(and(eq(auditLog.entityType, entityType), isNotNull(status)))
    .orderBy(asc(auditLog.createdAt), asc(auditLog.id));
}

/** Что входит в каждый вид истории агента. */
function agentHistoryCondition(agentId: string, filter: AgentHistoryFilter) {
  const actions = eq(auditLog.agentId, agentId);
  const status = and(eq(auditLog.entityType, "agent"), eq(auditLog.entityId, agentId));
  return { actions, status, all: or(actions, status) }[filter];
}

/** История агента: его действия и (или) его паузы и включения, новые сверху. */
export async function selectAgentHistory(
  executor: DbExecutor,
  agentId: string,
  filter: AgentHistoryFilter,
  limit: number,
): Promise<AuditEvent[]> {
  const rows = await executor
    .select({ event: auditLog, actorName: teamMembers.fullName })
    .from(auditLog)
    .innerJoin(teamMembers, eq(auditLog.actorMemberId, teamMembers.id))
    .where(agentHistoryCondition(agentId, filter))
    .orderBy(desc(auditLog.createdAt), desc(auditLog.id))
    .limit(limit);
  return rows.map(({ event, actorName }) => ({ ...event, actorName }));
}

/** По каждому агенту: последнее действие и сколько действий начиная с `since` (включительно). */
export async function selectAgentActivity(
  executor: DbExecutor,
  since: Date,
): Promise<(AgentActivity & { agentId: string | null })[]> {
  return executor
    .select({
      agentId: auditLog.agentId,
      lastActionAt: max(auditLog.createdAt),
      actionsLastDay: count(sql`case when ${gte(auditLog.createdAt, since)} then 1 end`),
    })
    .from(auditLog)
    .where(isNotNull(auditLog.agentId))
    .groupBy(auditLog.agentId);
}
