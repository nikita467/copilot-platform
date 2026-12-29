import { daysBetween } from "@/lib/date";
import type { MetricPoint, MetricTrend } from "@/modules/metrics/types";

/** Убирает хвост двоичных дробей: 62 − 56,9 должно быть 5,1, а не 5,1000000000000014. */
const roundPoints = (points: number) => Math.round(points * 100) / 100;

/**
 * Последняя неделя и изменение к предыдущей. `points` — новые сверху. null — данных нет.
 * Если недели идут не подряд, сравнивать не с чем: это уже не изменение за неделю.
 */
export function buildTrend(points: MetricPoint[]): MetricTrend | null {
  const [latest, before] = points;
  if (!latest) return null;
  if (!before || daysBetween(before.weekStart, latest.weekStart) !== 7) {
    return { latest, previous: null, change: null };
  }
  return { latest, previous: before, change: roundPoints(latest.value - before.value) };
}
