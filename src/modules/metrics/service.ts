import { buildTrend } from "@/modules/metrics/detect-drop";
import { selectLatestMetricValues } from "@/modules/metrics/repository";
import type { MetricName, MetricTrend } from "@/modules/metrics/types";

/** Последнее значение метрики и изменение к прошлой неделе. null — данных ещё нет. */
export async function getMetricTrend(metric: MetricName): Promise<MetricTrend | null> {
  return buildTrend(await selectLatestMetricValues(metric, 2));
}
