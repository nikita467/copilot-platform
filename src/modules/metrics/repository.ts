import { and, desc, eq, isNull } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import { metricValues } from "@/modules/metrics/schema";
import type { MetricName, MetricPoint } from "@/modules/metrics/types";

// Запросы к таблице metric_values — только здесь. Удалённые (deleted_at) не возвращаются.

/** Значения за последние недели, новые сверху. */
export async function selectLatestMetricValues(
  metric: MetricName,
  limit: number,
): Promise<MetricPoint[]> {
  return getDb()
    .select({ value: metricValues.value, weekStart: metricValues.weekStart })
    .from(metricValues)
    .where(and(eq(metricValues.metric, metric), isNull(metricValues.deletedAt)))
    .orderBy(desc(metricValues.weekStart))
    .limit(limit);
}
