import { pgEnum, pgTable, text } from "drizzle-orm/pg-core";

import { baseColumns } from "@/lib/db/columns";
import { AGENT_KEYS, AGENT_STATUSES } from "@/modules/agents/types";

export const agentKey = pgEnum("agent_key", AGENT_KEYS);
export const agentStatus = pgEnum("agent_status", AGENT_STATUSES);

/**
 * Агенты команды. Прав в таблице нет: они у всех одинаковые — читать и предлагать,
 * а записывает только человек, который подтвердил предложение (ADR 0005).
 */
export const agents = pgTable("agents", {
  ...baseColumns,
  key: agentKey("key").notNull().unique(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  capabilities: text("capabilities").array().notNull(),
  status: agentStatus("status").notNull().default("active"),
});

export type AgentRow = typeof agents.$inferSelect;
