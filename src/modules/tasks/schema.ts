import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  uuid,
} from "drizzle-orm/pg-core";

import { baseColumns } from "@/lib/db/columns";
import { RICE_IMPACT_VALUES, TASK_TITLE_MAX_LENGTH } from "@/modules/tasks/task-limits";
import { TASK_STATUSES } from "@/modules/tasks/task-status";
import { teamMembers } from "@/modules/team/schema";

export { RICE_IMPACT_VALUES, TASK_TITLE_MAX_LENGTH };

/** Статусы, которые хранятся в базе. «Просрочено» не хранится: его вычисляют из срока. */
export const taskStatus = pgEnum("task_status", TASK_STATUSES);

/**
 * Задачи. Поля RICE могут быть пустыми: задачу заводят раньше, чем оценивают.
 * Итоговую оценку RICE не храним — её считает сервис из этих четырёх чисел.
 */
export const tasks = pgTable(
  "tasks",
  {
    ...baseColumns,
    title: text("title").notNull(),
    assigneeId: uuid("assignee_id").references(() => teamMembers.id),
    estimateHours: numeric("estimate_hours", { precision: 6, scale: 1, mode: "number" }),
    status: taskStatus("status").notNull().default("todo"),
    dueDate: date("due_date", { mode: "string" }),
    riceReach: integer("rice_reach"),
    riceImpact: numeric("rice_impact", { precision: 3, scale: 2, mode: "number" }),
    riceConfidence: integer("rice_confidence"),
    riceEffort: numeric("rice_effort", { precision: 6, scale: 1, mode: "number" }),
  },
  (table) => [
    index("tasks_assignee_id_idx").on(table.assigneeId),
    index("tasks_status_idx").on(table.status),
    check(
      "tasks_title_length",
      sql`char_length(${table.title}) between 1 and ${sql.raw(String(TASK_TITLE_MAX_LENGTH))}`,
    ),
    check("tasks_estimate_hours_positive", sql`${table.estimateHours} > 0`),
    check("tasks_rice_reach_non_negative", sql`${table.riceReach} >= 0`),
    check(
      "tasks_rice_impact_allowed",
      sql`${table.riceImpact} in (${sql.raw(RICE_IMPACT_VALUES.join(", "))})`,
    ),
    check("tasks_rice_confidence_percent", sql`${table.riceConfidence} between 0 and 100`),
    check("tasks_rice_effort_positive", sql`${table.riceEffort} > 0`),
  ],
);

export type Task = typeof tasks.$inferSelect;
export type NewTask = typeof tasks.$inferInsert;
