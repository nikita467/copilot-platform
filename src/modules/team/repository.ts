import { and, asc, eq, ilike, isNull } from "drizzle-orm";

import { getDb, type DbExecutor, type DbTransaction } from "@/lib/db/client";
import { teamMembers, type TeamMember } from "@/modules/team/schema";

// Запросы к таблице team_members — только здесь. Удалённые (deleted_at) не возвращаются.

/** Участники команды по алфавиту. */
export async function listTeamMembers(executor: DbExecutor = getDb()): Promise<TeamMember[]> {
  return executor
    .select()
    .from(teamMembers)
    .where(isNull(teamMembers.deletedAt))
    .orderBy(asc(teamMembers.fullName));
}

/**
 * Участники, в имени которых есть шаблон, без учёта регистра, по алфавиту.
 * `pattern` — готовый шаблон ILIKE; он уходит в базу параметром.
 */
export async function searchTeamMembersByName(
  pattern: string,
  limit: number,
): Promise<TeamMember[]> {
  return getDb()
    .select()
    .from(teamMembers)
    .where(and(ilike(teamMembers.fullName, pattern), isNull(teamMembers.deletedAt)))
    .orderBy(asc(teamMembers.fullName))
    .limit(limit);
}

/**
 * Участник по id, если он не удалён. Внешний ключ про пометку deleted_at не знает,
 * поэтому перед назначением задачи проверяем сами.
 */
export async function findActiveTeamMember(
  executor: DbExecutor,
  id: string,
): Promise<TeamMember | undefined> {
  const [member] = await executor
    .select()
    .from(teamMembers)
    .where(and(eq(teamMembers.id, id), isNull(teamMembers.deletedAt)))
    .limit(1);
  return member;
}

/**
 * Вся действующая команда, строки заблокированы до конца транзакции. Нужна там, где правило
 * касается всех сразу («имена не повторяются»): два одновременных изменения пройдут по очереди.
 * Порядок по id одинаковый у всех, поэтому такие транзакции не заблокируют друг друга.
 */
export async function lockActiveTeam(tx: DbTransaction): Promise<TeamMember[]> {
  return tx
    .select()
    .from(teamMembers)
    .where(isNull(teamMembers.deletedAt))
    .orderBy(asc(teamMembers.id))
    .for("no key update");
}

export async function updateTeamMember(
  tx: DbTransaction,
  id: string,
  patch: Partial<Pick<TeamMember, "fullName" | "weeklyCapacityHours">>,
): Promise<void> {
  await tx.update(teamMembers).set(patch).where(eq(teamMembers.id, id));
}
