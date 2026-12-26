import { sql } from "drizzle-orm";
import { check, date, numeric, pgEnum, pgTable, unique } from "drizzle-orm/pg-core";

import { baseColumns } from "@/lib/db/columns";
import { METRICS } from "@/modules/metrics/types";

export const metricName = pgEnum("metric_name", METRICS);

/** Значения метрик по неделям, в процентах. Неделя записана своим понедельником. */
export const metricValues = pgTable(
  "metric_values",
  {
    ...baseColumns,
    metric: metricName("metric").notNull(),
    value: numeric("value", { precision: 5, scale: 2, mode: "number" }).notNull(),
    weekStart: date("week_start").notNull(),
  },
  (table) => [
    unique("metric_values_metric_week_unique").on(table.metric, table.weekStart),
    check("metric_values_percent", sql`${table.value} between 0 and 100`),
    check("metric_values_week_starts_on_monday", sql`extract(isodow from ${table.weekStart}) = 1`),
  ],
);

export type NewMetricValue = typeof metricValues.$inferInsert;
