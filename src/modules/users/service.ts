import { withTransaction } from "@/lib/db/client";
import type { Theme } from "@/lib/theme";
import { recordAuditEvent } from "@/modules/audit/service";
import { can, type Actor } from "@/modules/auth/permissions";
import { lockActiveTeam, updateTeamMember } from "@/modules/team/repository";
import { findUserByMemberForUpdate, updateUser } from "@/modules/users/repository";

// Свой профиль. Право profile.edit есть у всех ролей, но менять можно только себя: id чужого
// человека функции не принимают, берут участника из Actor.

type Refused = { success: false; reason: "forbidden" | "notFound" };

export type RenameResult =
  { success: true; changed: boolean } | Refused | { success: false; reason: "taken" };

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Меняет своё имя (уже проверенное nameSchema). Имена в команде не повторяются: иначе в журнале и
 * задачах было бы не понять, кто есть кто. Прежнее имя — не ошибка, но и не событие.
 */
export async function renameSelf(name: string, actor: Actor): Promise<RenameResult> {
  if (!can(actor.role, "profile.edit")) return { success: false, reason: "forbidden" };
  return withTransaction(async (tx) => {
    const team = await lockActiveTeam(tx);
    const me = team.find(({ id }) => id === actor.memberId);
    const user = await findUserByMemberForUpdate(tx, actor.memberId);
    if (!me || !user) return { success: false, reason: "notFound" };
    if (me.fullName === name) return { success: true, changed: false };
    if (team.some((other) => other.id !== me.id && sameName(other.fullName, name))) {
      return { success: false, reason: "taken" };
    }

    await updateTeamMember(tx, me.id, { fullName: name });
    // users.name — копия имени участника, поэтому отдельного события о ней нет.
    await updateUser(tx, user.id, { name });
    await recordAuditEvent(
      {
        actorType: "human",
        actorMemberId: me.id,
        action: "updated",
        entityType: "team_member",
        entityId: me.id,
        before: { fullName: me.fullName },
        after: { fullName: name },
      },
      tx,
    );
    return { success: true, changed: true };
  });
}

export type SetThemeResult = { success: true } | Refused;

/** Сохраняет свою тему. Та же самая — успех без события в журнале. */
export async function setOwnTheme(theme: Theme, actor: Actor): Promise<SetThemeResult> {
  if (!can(actor.role, "profile.edit")) return { success: false, reason: "forbidden" };
  return withTransaction(async (tx) => {
    const user = await findUserByMemberForUpdate(tx, actor.memberId);
    if (!user) return { success: false, reason: "notFound" };
    if (user.theme === theme) return { success: true };

    await updateUser(tx, user.id, { theme });
    await recordAuditEvent(
      {
        actorType: "human",
        actorMemberId: actor.memberId,
        action: "updated",
        entityType: "user",
        entityId: user.id,
        before: { theme: user.theme },
        after: { theme },
      },
      tx,
    );
    return { success: true };
  });
}
