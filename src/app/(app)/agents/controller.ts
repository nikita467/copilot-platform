import { io } from "next/cache";
import { notFound } from "next/navigation";
import { cache } from "react";

import { getCurrentUser } from "@/lib/current-member";
import { type AgentCard, getAgentCard, getAgents } from "@/modules/agents/service";
import type { AgentHistoryFilter, AgentListItem } from "@/modules/agents/types";

import { parseAgentId } from "./query";

// Контроллер раздела «Агенты»: проверяет адрес и зовёт сервис. В базу не ходит.

export async function loadAgents(): Promise<AgentListItem[]> {
  // «Сейчас» берём только во время настоящего запроса: в заготовке страницы время устарело бы.
  await io();
  await getCurrentUser();
  return getAgents(new Date());
}

/**
 * Неверный id или агента нет — страница «Агент не найден».
 * cache: заголовок вкладки и сама страница берут одну и ту же карточку.
 */
export const loadAgentCard = cache(
  async (rawId: string, filter: AgentHistoryFilter): Promise<AgentCard> => {
    await getCurrentUser();
    const id = parseAgentId(rawId);
    const agent = id === null ? null : await getAgentCard(id, filter);
    if (agent === null) notFound();
    return agent;
  },
);
