import { z } from "zod";

import {
  AGENT_HISTORY_FILTERS,
  AGENT_STATUSES,
  type AgentHistoryFilter,
  type AgentStatus,
} from "@/modules/agents/types";

export type RawSearchParams = Record<string, string | string[] | undefined>;

/**
 * Параметр адреса /agents/[id]?history=…
 * Адрес может набрать кто угодно: неверное значение молча заменяется на «Все».
 */
const agentQuerySchema = z.object({ history: z.enum(AGENT_HISTORY_FILTERS).catch("all") });

export function parseHistoryFilter(searchParams: RawSearchParams): AgentHistoryFilter {
  return agentQuerySchema.parse(searchParams).history;
}

/** Значение по умолчанию в адрес не пишем. */
export function buildAgentHref(id: string, filter: AgentHistoryFilter): string {
  return filter === "all" ? `/agents/${id}` : `/agents/${id}?history=${filter}`;
}

/** id из адреса или из браузера: всё, что не uuid, — null. */
export function parseAgentId(raw: unknown): string | null {
  const result = z.uuid().safeParse(raw);
  return result.success ? result.data : null;
}

export function parseAgentStatus(raw: unknown): AgentStatus | null {
  const result = z.enum(AGENT_STATUSES).safeParse(raw);
  return result.success ? result.data : null;
}
