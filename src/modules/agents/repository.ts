import { and, asc, eq, isNull } from "drizzle-orm";

import { getDb, type DbTransaction } from "@/lib/db/client";
import { agents, type AgentRow } from "@/modules/agents/schema";
import type { AgentKey, AgentStatus } from "@/modules/agents/types";

// Запросы к таблице agents — только здесь. Удалённые (deleted_at) не возвращаются.

/** Агенты по алфавиту. */
export async function listAgents(): Promise<AgentRow[]> {
  return getDb().select().from(agents).where(isNull(agents.deletedAt)).orderBy(asc(agents.name));
}

export async function findAgent(id: string): Promise<AgentRow | undefined> {
  const [row] = await getDb()
    .select()
    .from(agents)
    .where(and(eq(agents.id, id), isNull(agents.deletedAt)))
    .limit(1);
  return row;
}

/** Агент для смены статуса. Строка блокируется: два одновременных нажатия выполнятся по очереди. */
export async function findAgentForUpdate(
  tx: DbTransaction,
  id: string,
): Promise<AgentRow | undefined> {
  const [row] = await tx
    .select()
    .from(agents)
    .where(and(eq(agents.id, id), isNull(agents.deletedAt)))
    .limit(1)
    .for("update");
  return row;
}

/** Агент по постоянному имени. До конца транзакции его нельзя поставить на паузу. */
export async function findAgentByKey(
  tx: DbTransaction,
  key: AgentKey,
): Promise<AgentRow | undefined> {
  const [row] = await tx
    .select()
    .from(agents)
    .where(and(eq(agents.key, key), isNull(agents.deletedAt)))
    .limit(1)
    .for("share");
  return row;
}

/**
 * То же, но строка блокируется целиком: две одновременные проверки одного агента
 * выполнятся по очереди, и вторая увидит предложения первой.
 */
export async function findAgentByKeyForUpdate(
  tx: DbTransaction,
  key: AgentKey,
): Promise<AgentRow | undefined> {
  const [row] = await tx
    .select()
    .from(agents)
    .where(and(eq(agents.key, key), isNull(agents.deletedAt)))
    .limit(1)
    .for("update");
  return row;
}

export async function updateAgentStatus(
  tx: DbTransaction,
  id: string,
  status: AgentStatus,
): Promise<void> {
  await tx.update(agents).set({ status }).where(eq(agents.id, id));
}
