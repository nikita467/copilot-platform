import { and, asc, eq, isNull, sql } from "drizzle-orm";

import { getDb, type DbExecutor, type DbTransaction } from "@/lib/db/client";
import type { Theme } from "@/lib/theme";
import { teamMembers } from "@/modules/team/schema";
import { users, type AppRole, type User } from "@/modules/users/schema";

// Запросы к таблице users — только здесь. Удалённые (deleted_at) не возвращаются.

const byEmail = (email: string) =>
  and(eq(sql`lower(${users.email})`, email.trim().toLowerCase()), isNull(users.deletedAt));

/** Пользователь по почте без учёта регистра — так же устроен уникальный индекс. */
export async function findUserByEmail(email: string): Promise<User | undefined> {
  const [user] = await getDb().select().from(users).where(byEmail(email)).limit(1);
  return user;
}

/** Пользователь вместе с участником команды, от имени которого он действует. */
export type ActiveUserRecord = {
  userId: string;
  memberId: string;
  name: string;
  email: string;
  role: AppRole;
};

export type LoginRecord = ActiveUserRecord & { passwordHash: string | null };

const activeUserColumns = {
  userId: users.id,
  memberId: teamMembers.id,
  name: teamMembers.fullName,
  email: users.email,
  role: users.appRole,
};

const isActiveMember = and(eq(teamMembers.userId, users.id), isNull(teamMembers.deletedAt));

/**
 * Данные для входа по почте. Только если у пользователя есть действующий участник команды:
 * все действия в приложении пишутся в журнал от имени участника.
 */
export async function findLoginByEmail(email: string): Promise<LoginRecord | undefined> {
  const [record] = await getDb()
    .select({ ...activeUserColumns, passwordHash: users.passwordHash })
    .from(users)
    .innerJoin(teamMembers, isActiveMember)
    .where(byEmail(email))
    .limit(1);
  return record;
}

/** Вошедший пользователь по id из сессии: только действующий, без хеша пароля. */
export async function findActiveUserById(
  userId: string,
): Promise<(ActiveUserRecord & { theme: Theme | null }) | undefined> {
  const [record] = await getDb()
    .select({ ...activeUserColumns, theme: users.theme })
    .from(users)
    .innerJoin(teamMembers, isActiveMember)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1);
  return record;
}

/** Пользователь участника команды. Строка заблокирована до конца транзакции. */
export async function findUserByMemberForUpdate(
  tx: DbTransaction,
  memberId: string,
): Promise<User | undefined> {
  const [row] = await tx
    .select({ user: users })
    .from(users)
    .innerJoin(teamMembers, isActiveMember)
    .where(and(eq(teamMembers.id, memberId), isNull(users.deletedAt)))
    .for("no key update", { of: users });
  return row?.user;
}

export async function updateUser(
  tx: DbTransaction,
  id: string,
  patch: Partial<Pick<User, "name" | "theme" | "appRole">>,
): Promise<void> {
  await tx.update(users).set(patch).where(eq(users.id, id));
}

/** Кто из команды может войти и с какой ролью. */
export type TeamRole = { userId: string; memberId: string; appRole: AppRole };

const teamRoles = (executor: DbExecutor) =>
  executor
    .select({ userId: users.id, memberId: teamMembers.id, appRole: users.appRole })
    .from(users)
    .innerJoin(teamMembers, isActiveMember)
    .where(isNull(users.deletedAt))
    .orderBy(asc(users.id));

export async function listTeamRoles(): Promise<TeamRole[]> {
  return teamRoles(getDb());
}

/** То же, но строки пользователей заблокированы до конца транзакции. Звать после lockActiveTeam. */
export async function lockTeamRoles(tx: DbTransaction): Promise<TeamRole[]> {
  return teamRoles(tx).for("no key update", { of: users });
}
