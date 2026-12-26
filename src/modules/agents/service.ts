import { withTransaction } from "@/lib/db/client";
import { describeAgentEvent, type AgentHistoryItem } from "@/modules/agents/agent-history";
import {
  findAgent,
  findAgentForUpdate,
  listAgents,
  updateAgentStatus,
} from "@/modules/agents/repository";
import type { AgentRow } from "@/modules/agents/schema";
import type { Agent, AgentHistoryFilter, AgentListItem, AgentStatus } from "@/modules/agents/types";
import { listAgentActivity, listAgentHistory, recordAuditEvent } from "@/modules/audit/service";
import { can, type Actor } from "@/modules/auth/permissions";
import { getTaskTitles } from "@/modules/tasks/service";
import { listTeamMembers } from "@/modules/team/repository";

// Здесь нет функций, которыми агент меняет данные проекта. Агент только предлагает, а действие
// выполняет сервис раздела после подтверждения человека (ADR 0005, модуль proposals).
// Права (ADR 0012): смотрят все роли, ставит на паузу и включает только владелец (agents.manage).

const DAY_MS = 24 * 60 * 60 * 1000;

const toAgent = ({ id, key, name, role, capabilities, status }: AgentRow): Agent => ({
  id,
  key,
  name,
  role,
  capabilities,
  status,
});

/** Агенты по алфавиту: когда каждый последний раз действовал и сколько раз за сутки до `now`. */
export async function getAgents(now: Date): Promise<AgentListItem[]> {
  const since = new Date(now.getTime() - DAY_MS);
  const [rows, activity] = await Promise.all([listAgents(), listAgentActivity(since)]);
  return rows.map((row) => ({
    ...toAgent(row),
    ...(activity.get(row.id) ?? { lastActionAt: null, actionsLastDay: 0 }),
  }));
}

export type AgentCard = Agent & { history: AgentHistoryItem[] };

/** Агент и его история по фильтру, новые сверху. null — агента нет. */
export async function getAgentCard(
  id: string,
  filter: AgentHistoryFilter,
): Promise<AgentCard | null> {
  const agent = await findAgent(id);
  if (!agent) return null;

  const [events, members] = await Promise.all([listAgentHistory(id, filter), listTeamMembers()]);
  const taskIds = events
    .filter((event) => event.entityType === "task")
    .map((event) => event.entityId);
  const taskTitles = await getTaskTitles([...new Set(taskIds)]);
  const memberNames = new Map(members.map((member) => [member.id, member.fullName]));
  return {
    ...toAgent(agent),
    history: events.map((event) => describeAgentEvent(event, memberNames, taskTitles)),
  };
}

export type SetAgentStatusResult =
  { success: true } | { success: false; notFound: true } | { success: false; forbidden: true };

/**
 * Ставит агента на паузу или включает. Статус и запись в журнале — в одной транзакции.
 * Передаётся нужный статус, а не «переключить»: повторное нажатие ничего не меняет и не пишет.
 */
export async function setAgentStatus(
  id: string,
  status: AgentStatus,
  actor: Actor,
): Promise<SetAgentStatusResult> {
  if (!can(actor.role, "agents.manage")) return { success: false, forbidden: true };
  return withTransaction(async (tx) => {
    const agent = await findAgentForUpdate(tx, id);
    if (!agent) return { success: false, notFound: true };
    if (agent.status === status) return { success: true };

    await updateAgentStatus(tx, id, status);
    await recordAuditEvent(
      {
        actorType: "human",
        actorMemberId: actor.memberId,
        action: "updated",
        entityType: "agent",
        entityId: id,
        before: { status: agent.status },
        after: { status },
      },
      tx,
    );
    return { success: true };
  });
}
