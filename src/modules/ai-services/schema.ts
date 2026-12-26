import { sql } from "drizzle-orm";
import { check, pgEnum, pgTable, text } from "drizzle-orm/pg-core";

import { baseColumns } from "@/lib/db/columns";
import {
  AI_SERVICE_CATEGORIES,
  AI_SERVICE_KEYS,
  AI_SERVICE_STATUSES,
} from "@/modules/ai-services/types";

export const aiServiceKey = pgEnum("ai_service_key", AI_SERVICE_KEYS);
export const aiServiceCategory = pgEnum("ai_service_category", AI_SERVICE_CATEGORIES);
export const aiServiceStatus = pgEnum("ai_service_status", AI_SERVICE_STATUSES);

/** Каталог AI-сервисов (ADR 0006). Запуски хранятся не здесь, а в audit_log. */
export const aiServices = pgTable(
  "ai_services",
  {
    ...baseColumns,
    key: aiServiceKey("key").notNull().unique(),
    name: text("name").notNull(),
    description: text("description").notNull(),
    category: aiServiceCategory("category").notNull(),
    inputDescription: text("input_description").notNull(),
    outputDescription: text("output_description").notNull(),
    examples: text("examples").array().notNull(),
    status: aiServiceStatus("status").notNull().default("enabled"),
    disabledReason: text("disabled_reason"),
  },
  (table) => [
    // Выключенный сервис обязан объяснить почему.
    check(
      "ai_services_disabled_reason_matches_status",
      sql`(${table.status} = 'disabled') = (${table.disabledReason} is not null)`,
    ),
  ],
);

export type AiServiceRow = typeof aiServices.$inferSelect;
export type NewAiServiceRow = typeof aiServices.$inferInsert;
