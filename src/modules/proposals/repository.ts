import { and, asc, eq, isNull } from "drizzle-orm";

import { getDb, type DbExecutor, type DbTransaction } from "@/lib/db/client";
import {
  assistantProposals,
  type NewProposalRow,
  type ProposalPayload,
  type ProposalRow,
} from "@/modules/proposals/schema";
import type { Proposal, ProposalAction } from "@/modules/proposals/types";
import { tasks } from "@/modules/tasks/schema";
import { teamMembers } from "@/modules/team/schema";

// Запросы к таблице assistant_proposals — только здесь. Удалённые (deleted_at) не возвращаются.

/** Поля предложения с именами. Нужны соединения с tasks и team_members. */
const PROPOSAL_COLUMNS = {
  id: assistantProposals.id,
  status: assistantProposals.status,
  staleReason: assistantProposals.staleReason,
  title: assistantProposals.title,
  reason: assistantProposals.reason,
  task: { id: tasks.id, title: tasks.title },
  decidedByName: teamMembers.fullName,
  decidedAt: assistantProposals.decidedAt,
};

/** Предложение с названием задачи и именем того, кто решил. Если задачу удалили, task — null. */
export async function findProposal(
  id: string,
  executor: DbExecutor = getDb(),
): Promise<Proposal | undefined> {
  const [row] = await executor
    .select(PROPOSAL_COLUMNS)
    .from(assistantProposals)
    .leftJoin(tasks, and(eq(assistantProposals.taskId, tasks.id), isNull(tasks.deletedAt)))
    .leftJoin(teamMembers, eq(assistantProposals.decidedBy, teamMembers.id))
    .where(and(eq(assistantProposals.id, id), isNull(assistantProposals.deletedAt)))
    .limit(1);
  return row;
}

/** Все предложения этого типа, которые ждут решения, старые сверху. */
export async function listPendingProposals(
  actionType: ProposalAction,
  executor: DbExecutor = getDb(),
): Promise<{ proposal: Proposal; payload: ProposalPayload }[]> {
  const rows = await executor
    .select({ ...PROPOSAL_COLUMNS, payload: assistantProposals.payload })
    .from(assistantProposals)
    .leftJoin(tasks, and(eq(assistantProposals.taskId, tasks.id), isNull(tasks.deletedAt)))
    .leftJoin(teamMembers, eq(assistantProposals.decidedBy, teamMembers.id))
    .where(
      and(
        eq(assistantProposals.actionType, actionType),
        eq(assistantProposals.status, "pending"),
        isNull(assistantProposals.deletedAt),
      ),
    )
    .orderBy(asc(assistantProposals.createdAt), asc(assistantProposals.id));
  return rows.map(({ payload, ...proposal }) => ({ proposal, payload }));
}

/** Предложение для решения. Строка блокируется: два одновременных нажатия выполнятся по очереди. */
export async function findProposalForUpdate(
  tx: DbTransaction,
  id: string,
): Promise<ProposalRow | undefined> {
  const [row] = await tx
    .select()
    .from(assistantProposals)
    .where(and(eq(assistantProposals.id, id), isNull(assistantProposals.deletedAt)))
    .limit(1)
    .for("update");
  return row;
}

/** Предложение по задаче, которое ещё ждёт решения. Строка блокируется. */
export async function findPendingForUpdate(
  tx: DbTransaction,
  taskId: string,
  actionType: ProposalAction,
): Promise<ProposalRow | undefined> {
  const [row] = await tx
    .select()
    .from(assistantProposals)
    .where(
      and(
        eq(assistantProposals.taskId, taskId),
        eq(assistantProposals.actionType, actionType),
        eq(assistantProposals.status, "pending"),
        isNull(assistantProposals.deletedAt),
      ),
    )
    .limit(1)
    .for("update");
  return row;
}

/**
 * Вставляет предложение. undefined — по этой задаче уже появилось другое ожидающее:
 * его успел создать одновременный запрос, а второе не пускает уникальный индекс.
 */
export async function insertProposal(
  tx: DbTransaction,
  row: NewProposalRow,
): Promise<string | undefined> {
  const [inserted] = await tx
    .insert(assistantProposals)
    .values(row)
    .onConflictDoNothing()
    .returning({ id: assistantProposals.id });
  return inserted?.id;
}

type ProposalPatch = Partial<
  Pick<
    NewProposalRow,
    "title" | "reason" | "agentId" | "status" | "staleReason" | "decidedBy" | "decidedAt"
  >
>;

export async function updateProposal(
  tx: DbTransaction,
  id: string,
  patch: ProposalPatch,
): Promise<void> {
  await tx.update(assistantProposals).set(patch).where(eq(assistantProposals.id, id));
}
