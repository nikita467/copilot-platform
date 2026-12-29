import { getWeekStart } from "@/lib/date";
import type { DailyConversion, MetricPoint } from "@/modules/metrics/types";

const DAYS_IN_WEEK = 7;

/**
 * Конверсия по неделям, новые сверху: все успешные за неделю ÷ все открытия.
 * Неделя без какого-то дня или без открытий пропускается: её цифра была бы неполной.
 */
export function toWeeklyConversion(days: DailyConversion[]): MetricPoint[] {
  const weeks = new Map<string, { days: number; opened: number; succeeded: number }>();
  for (const { day, opened, succeeded } of days) {
    const weekStart = getWeekStart(day);
    const week = weeks.get(weekStart) ?? { days: 0, opened: 0, succeeded: 0 };
    weeks.set(weekStart, {
      days: week.days + 1,
      opened: week.opened + opened,
      succeeded: week.succeeded + succeeded,
    });
  }
  return [...weeks]
    .filter(([, week]) => week.days === DAYS_IN_WEEK && week.opened > 0)
    .map(([weekStart, { opened, succeeded }]) => ({
      weekStart,
      value: Math.round((succeeded / opened) * 10_000) / 100,
    }))
    .sort((a, b) => b.weekStart.localeCompare(a.weekStart));
}
