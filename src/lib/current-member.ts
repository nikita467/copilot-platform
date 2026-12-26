import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import { getAuthOptions } from "@/modules/auth/auth-options";
import { LOGIN_PATH } from "@/modules/auth/login-path";
import { getActiveUser } from "@/modules/auth/service";
import { can, type Actor, type Permission } from "@/modules/auth/permissions";
import type { CurrentUser } from "@/modules/auth/types";

/**
 * Кто вошёл, или null. Для API-маршрутов и страницы входа, где переадресация не нужна.
 * cache: шапка, заголовок вкладки и страница спрашивают базу один раз за запрос.
 */
export const findCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Кто вошёл, решает только настоящий запрос. К тому же Auth.js при каждой проверке создаёт
  // случайный токен, а в заготовке страницы случайные значения запрещены.
  await connection();
  const session: { user?: { id?: string } } | null = await getServerSession(getAuthOptions());
  const userId = session?.user?.id;
  return userId ? getActiveUser(userId) : null;
});

/**
 * Кто вошёл. Без входа — переход на страницу входа. proxy.ts уже отсёк тех, у кого нет cookie;
 * здесь вторая проверка, рядом с данными: cookie может быть у человека, которого уже удалили.
 * redirect работает через исключение: внутри try его нужно пропустить дальше (logActionError).
 */
export async function getCurrentUser(): Promise<CurrentUser> {
  return (await findCurrentUser()) ?? redirect(LOGIN_PATH);
}

/** id участника команды, от имени которого человек работает: он попадает в журнал. */
export async function getCurrentMemberId(): Promise<string> {
  return (await getCurrentUser()).memberId;
}

/** Кто действует: участник и роль. Сервисы по роли решают, можно ли (ADR 0012). */
export async function getCurrentActor(): Promise<Actor> {
  const { memberId, role } = await getCurrentUser();
  return { memberId, role };
}

/** Показывать ли кнопку. Только для интерфейса: само действие всегда проверяет сервис. */
export async function currentUserCan(permission: Permission): Promise<boolean> {
  return can((await getCurrentUser()).role, permission);
}
