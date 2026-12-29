import { getWeekStart } from "@/lib/date";
import { buildTrend } from "@/modules/metrics/detect-drop";
import { selectLatestDailyConversion } from "@/modules/metrics/repository";
import type { MetricProduct, MetricTrend } from "@/modules/metrics/types";
import { toWeeklyConversion } from "@/modules/metrics/weekly-conversion";

/** В трёх неделях данных точно есть две полные, даже если последняя оборвалась. */
const DAYS_TO_READ = 21;

/**
 * Конверсия продукта за последнюю полную неделю и изменение к предыдущей.
 * Текущая неделя не входит: она не закончилась. null — данных ещё нет.
 */
export async function getConversionTrend(
  product: MetricProduct,
  today: string,
): Promise<MetricTrend | null> {
  const days = await selectLatestDailyConversion(product, getWeekStart(today), DAYS_TO_READ);
  return buildTrend(toWeeklyConversion(days));
}
