import { withTransaction, type DbExecutor, type DbTransaction } from "@/lib/db/client";
import { findAgentByKey } from "@/modules/agents/repository";
import type { AssistantSuggestion } from "@/modules/assistant/types";
import { recordAuditEvent } from "@/modules/audit/service";
import { can, type Actor } from "@/modules/auth/permissions";
import { ACTION_HANDLERS, isSamePayload, toPayload } from "@/modules/proposals/action-handlers";
import {
  findPendingForUpdate,
  findProposal,
  findProposalForUpdate,
  insertProposal,
  listPendingProposals,
  updateProposal,
} from "@/modules/proposals/repository";
import { reassignPayloadSchema, type ProposalRow } from "@/modules/proposals/schema";
import type { Proposal, ProposalStatus, StaleReason } from "@/modules/proposals/types";

// Ассистент предлагает, человек решает (ADR 0005).
// Права (ADR 0012): читают все роли, сохраняют и решают владелец и участник (proposals.decide).

const canDecide = (actor: Actor) => can(actor.role, "proposals.decide");

type Decision = { status: Exclude<ProposalStatus, "pending">; staleReason?: StaleReason };

/** Записывает решение в предложение и в журнал. Автор события — человек, который нажал кнопку. */
async function decide(
  tx: DbTransaction,
  id: string,
  memberId: string,
  { status, staleReason }: Decision,
): Promise<void> {
  await updateProposal(tx, id, { status, staleReason, decidedBy: memberId, decidedAt: new Date() });
  await recordAuditEvent(
    {
      actorType: "human",
      actorMemberId: memberId,
      action: "updated",
      entityType: "assistant_proposal",
      entityId: id,
      before: { status: "pending" },
      after: staleReason ? { status, staleReason } : { status },
    },
    tx,
  );
}

async function saveSuggestion(
  tx: DbTransaction,
  suggestion: AssistantSuggestion,
  memberId: string,
  agentId: string | null,
): Promise<string> {
  const { kind, task, title, reason } = suggestion;
  const payload = toPayload(suggestion);
  const pending = await findPendingForUpdate(tx, task.id, kind);
  if (pending && isSamePayload(pending.payload, payload)) {
    // Цифры нагрузки могли измениться: человек должен решать по свежему тексту.
    await updateProposal(tx, pending.id, { title, reason, agentId });
    return pending.id;
  }
  if (pending)
    await decide(tx, pending.id, memberId, { status: "stale", staleReason: "superseded" });

  const row = { actionType: kind, taskId: task.id, agentId, payload, title, reason };
  const id = (await insertProposal(tx, row)) ?? (await findPendingForUpdate(tx, task.id, kind))?.id;
  if (id === undefined) throw new Error("Не удалось сохранить предложение ассистента");
  return id;
}

async function getExisting(tx: DbTransaction, id: string): Promise<Proposal> {
  const proposal = await findProposal(id, tx);
  if (!proposal) throw new Error(`Предложение ${id} пропало во время транзакции`);
  return proposal;
}

export type SavedSuggestions = {
  proposals: Proposal[];
  /** Имена агентов, чьи предложения пропущены: они на паузе. */
  pausedAgents: string[];
};

/**
 * Сохраняет предложения из ответа ассистента, чтобы их можно было подтвердить.
 * Такое же ожидающее берётся повторно, другое по той же задаче становится «устарело».
 * Агент на паузе ничего не предлагает: его предложения пропускаются, а имя попадает в ответ.
 * После отказа создаётся новое: человек спросил ещё раз — значит, мог передумать.
 * "forbidden" — предложения были, но у роли нет права решать: в базу ничего не пишется.
 */
export async function saveSuggestions(
  suggestions: AssistantSuggestion[],
  actor: Actor,
): Promise<SavedSuggestions | "forbidden"> {
  if (suggestions.length === 0) return { proposals: [], pausedAgents: [] };
  if (!canDecide(actor)) return "forbidden";
  return withTransaction((tx) => saveSuggestionsInTransaction(tx, suggestions, actor.memberId));
}

/**
 * То же внутри чужой транзакции: например, вместе с уведомлением о предложении.
 * Права здесь не проверяются: это делает тот, кто открыл транзакцию.
 */
export async function saveSuggestionsInTransaction(
  tx: DbTransaction,
  suggestions: AssistantSuggestion[],
  memberId: string,
): Promise<SavedSuggestions> {
  const proposals: Proposal[] = [];
  const pausedAgents = new Set<string>();
  for (const suggestion of suggestions) {
    // Агентов в базе может ещё не быть — тогда предложение сохраняется без агента.
    const agent = await findAgentByKey(tx, ACTION_HANDLERS[suggestion.kind].agentKey);
    if (agent?.status === "paused") {
      pausedAgents.add(agent.name);
      continue;
    }
    const id = await saveSuggestion(tx, suggestion, memberId, agent?.id ?? null);
    proposals.push(await getExisting(tx, id));
  }
  return { proposals, pausedAgents: [...pausedAgents] };
}

export async function getProposal(id: string): Promise<Proposal | null> {
  return (await findProposal(id)) ?? null;
}

export type PendingReassignment = {
  proposal: Proposal;
  /** С кого предлагают снять задачу. */
  fromMemberId: string;
};

/** Предложения передать задачу, которые ждут решения, старые сверху. */
export async function getPendingReassignments(
  executor?: DbExecutor,
): Promise<PendingReassignment[]> {
  const rows = await listPendingProposals("reassign_task", executor);
  return rows.map(({ proposal, payload }) => ({
    proposal,
    fromMemberId: reassignPayloadSchema.parse(payload).fromMemberId,
  }));
}

/** null — предложения нет, "forbidden" — у роли нет права решать. */
export type DecideResult = Proposal | null | "forbidden";

/**
 * Решение по предложению, в одной транзакции. null — предложения нет.
 * Если решение уже принято, ничего не делает и возвращает то, что есть:
 * поэтому повторное нажатие безопасно.
 */
async function decideOnce(
  id: string,
  actor: Actor,
  work: (
    tx: DbTransaction,
    proposal: Pick<ProposalRow, "actionType" | "taskId" | "payload" | "agentId">,
  ) => Promise<void>,
): Promise<DecideResult> {
  if (!canDecide(actor)) return "forbidden";
  return withTransaction(async (tx) => {
    const proposal = await findProposalForUpdate(tx, id);
    if (!proposal) return null;
    if (proposal.status === "pending") await work(tx, proposal);
    return getExisting(tx, id);
  });
}

/**
 * Подтверждает и выполняет предложение. Сначала проверяет, что ничего не изменилось:
 * иначе предложение становится «устарело», а задача остаётся как есть.
 */
export async function confirmProposal(id: string, actor: Actor): Promise<DecideResult> {
  const { memberId } = actor;
  return decideOnce(id, actor, async (tx, { actionType, taskId, payload, agentId }) => {
    const handler = ACTION_HANDLERS[actionType];
    const staleReason = await handler.findStaleReason(tx, taskId, payload);
    if (staleReason !== null) return decide(tx, id, memberId, { status: "stale", staleReason });

    const result = await handler.execute(tx, payload, { taskId, memberId, agentId });
    // Сюда не должны попасть: всё проверено выше. Исключение откатит транзакцию целиком.
    if (!result.success)
      throw new Error(`Не удалось выполнить действие ${actionType} с задачей ${taskId}`);
    await decide(tx, id, memberId, { status: "confirmed" });
  });
}

/** Отклоняет предложение: задача не меняется, отказ остаётся в журнале. */
export async function rejectProposal(id: string, actor: Actor): Promise<DecideResult> {
  return decideOnce(id, actor, (tx) => decide(tx, id, actor.memberId, { status: "rejected" }));
}
