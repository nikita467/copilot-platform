import { getWeekStart, shiftIsoDate } from "@/lib/date";
import type { NewMetricValue } from "@/modules/metrics/schema";

/** Конверсия оплаты по неделям, от старой к новой: три недели ровно, потом падение. */
const PAYMENT_CONVERSION = [62, 62, 62, 51];

const metric = (n: number) => `e1000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/**
 * Строки метрик для вставки. Последняя — прошлая неделя относительно `today` (YYYY-MM-DD):
 * текущая ещё не закончилась, и её цифры были бы неполными.
 */
export function buildMetricRows(today: string): (NewMetricValue & { id: string })[] {
  const thisWeek = getWeekStart(today);
  return PAYMENT_CONVERSION.map((value, index) => ({
    id: metric(index + 1),
    metric: "payment_conversion",
    value,
    weekStart: shiftIsoDate(thisWeek, (index - PAYMENT_CONVERSION.length) * 7),
  }));
}
