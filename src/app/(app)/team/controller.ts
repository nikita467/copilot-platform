import { io } from "next/cache";
import { notFound } from "next/navigation";
import { cache } from "react";

import { getCurrentUser } from "@/lib/current-member";
import { toLocalIsoDate } from "@/lib/date";
import { getPendingReassignments } from "@/modules/proposals/service";
import type { ProposalView } from "@/modules/proposals/types";
import {
  getMemberWorkload,
  getTeamLoad,
  type MemberLoad,
  type MemberWorkload,
} from "@/modules/team/service";

import { toProposalView } from "../assistant/proposal-view";
import { parseMemberId } from "./member-id";

// Контроллер раздела «Команда»: проверяет адрес и зовёт сервисы. В базу не ходит.

type TeamPageData = { load: MemberLoad[]; proposals: ProposalView[] };

export async function loadTeam(): Promise<TeamPageData> {
  // Читаем при каждом запросе: в заготовке страницы цифры устарели бы.
  await io();
  const { role } = await getCurrentUser();
  const [load, pending] = await Promise.all([getTeamLoad(), getPendingReassignments()]);
  return { load, proposals: pending.map(({ proposal }) => toProposalView(proposal, role)) };
}

/**
 * Неверный id или участника нет — страница «Участник не найден».
 * cache: заголовок вкладки и сама страница берут одни и те же данные.
 */
export const loadMember = cache(async (rawId: string): Promise<MemberWorkload> => {
  await io();
  await getCurrentUser();
  const id = parseMemberId(rawId);
  const member = id === null ? null : await getMemberWorkload(id, toLocalIsoDate(new Date()));
  if (member === null) notFound();
  return member;
});
