import { io } from "next/cache";

import { getCurrentActor } from "@/lib/current-member";
import { can } from "@/modules/auth/permissions";
import { getTeamSettings, type MemberSettings } from "@/modules/team/members-service";

export async function loadTeamSettings(): Promise<{
  members: MemberSettings[];
  canManage: boolean;
}> {
  // Читаем при каждом запросе: в заготовке страницы данные устарели бы.
  await io();
  const actor = await getCurrentActor();
  return { members: await getTeamSettings(actor), canManage: can(actor.role, "team.manage") };
}
