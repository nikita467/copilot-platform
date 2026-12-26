import { type DbTransaction, withTransaction } from "@/lib/db/client";
import type { AuditFields, AuditLogRow } from "@/modules/audit/schema";
import { recordAuditEvent } from "@/modules/audit/service";
import { can, type Actor } from "@/modules/auth/permissions";
import type { MemberUpdate } from "@/modules/team/member-form-schema";
import { listTeamMembers, lockActiveTeam, updateTeamMember } from "@/modules/team/repository";
import type { TeamMember } from "@/modules/team/schema";
import { listTeamRoles, lockTeamRoles, updateUser } from "@/modules/users/repository";
import type { AppRole } from "@/modules/users/types";

// Вкладка «Команда» в настройках. Состав и часы видят все роли, а роли в приложении — только тот,
// кто ими управляет (team.manage): остальным они ни к чему.

export type MemberSettings = {
  id: string;
  fullName: string;
  position: TeamMember["role"];
  weeklyCapacityHours: number;
  isSelf: boolean;
  /** null — входа в приложение у человека нет или смотрящему роли не показываем. */
  appRole: AppRole | null;
};

/** Команда по алфавиту. */
export async function getTeamSettings(actor: Actor): Promise<MemberSettings[]> {
  const canManage = can(actor.role, "team.manage");
  const [members, roles] = await Promise.all([listTeamMembers(), canManage ? listTeamRoles() : []]);
  const roleOf = new Map(roles.map(({ memberId, appRole }) => [memberId, appRole]));
  return members.map(({ id, fullName, role, weeklyCapacityHours }) => ({
    id,
    fullName,
    position: role,
    weeklyCapacityHours,
    isSelf: id === actor.memberId,
    appRole: roleOf.get(id) ?? null,
  }));
}

export type UpdateMemberResult =
  | { success: true; changed: boolean }
  | { success: false; reason: "forbidden" | "notFound" | "ownRole" | "noLogin" };

/**
 * Меняет роль участника и (или) его часы в неделю. На каждую изменённую запись — своё событие.
 *
 * Свою роль менять нельзя, а право проверяем ещё раз уже под блокировкой: если два владельца
 * одновременно снимают роль друг с друга, второй к этому моменту уже не владелец и получит отказ.
 * Поэтому хотя бы один владелец остаётся всегда.
 */
export async function updateMember(
  id: string,
  { appRole, weeklyCapacityHours }: MemberUpdate,
  actor: Actor,
): Promise<UpdateMemberResult> {
  if (!can(actor.role, "team.manage")) return { success: false, reason: "forbidden" };
  return withTransaction(async (tx) => {
    const team = await lockActiveTeam(tx);
    const roles = await lockTeamRoles(tx);
    const actorRole = roles.find(({ memberId }) => memberId === actor.memberId)?.appRole;
    if (!actorRole || !can(actorRole, "team.manage"))
      return { success: false, reason: "forbidden" };

    const member = team.find((item) => item.id === id);
    if (!member) return { success: false, reason: "notFound" };
    const login = roles.find(({ memberId }) => memberId === id);
    if (appRole !== undefined && !login) return { success: false, reason: "noLogin" };

    const roleChanged = appRole !== undefined && appRole !== login?.appRole;
    if (roleChanged && id === actor.memberId) return { success: false, reason: "ownRole" };
    const hoursChanged =
      weeklyCapacityHours !== undefined && weeklyCapacityHours !== member.weeklyCapacityHours;

    if (roleChanged && login) {
      await updateUser(tx, login.userId, { appRole });
      await recordChange(tx, actor, "user", login.userId, { appRole: login.appRole }, { appRole });
    }
    if (hoursChanged) {
      const before = { weeklyCapacityHours: member.weeklyCapacityHours };
      await updateTeamMember(tx, id, { weeklyCapacityHours });
      await recordChange(tx, actor, "team_member", id, before, { weeklyCapacityHours });
    }
    return { success: true, changed: roleChanged || hoursChanged };
  });
}

async function recordChange(
  tx: DbTransaction,
  actor: Actor,
  entityType: AuditLogRow["entityType"],
  entityId: string,
  before: AuditFields,
  after: AuditFields,
): Promise<void> {
  await recordAuditEvent(
    {
      actorType: "human",
      actorMemberId: actor.memberId,
      action: "updated",
      entityType,
      entityId,
      before,
      after,
    },
    tx,
  );
}
