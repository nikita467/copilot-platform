import { shiftIsoDate } from "@/lib/date";

/** Периоды на дашборде. Файл без импортов базы: им пользуются и компоненты. */
export const METRIC_PERIODS = ["today", "yesterday", "week", "month", "quarter", "year"] as const;
export type MetricPeriod = (typeof METRIC_PERIODS)[number];

export const DEFAULT_METRIC_PERIOD: MetricPeriod = "week";

/** Отрезок дат YYYY-MM-DD, обе границы входят. */
export type DateRange = { from: string; to: string };

/** Сколько полных дней в периоде. «Сегодня» сюда не входит: день ещё идёт. */
const FULL_DAYS = { yesterday: 1, week: 7, month: 30, quarter: 90, year: 365 } as const;

/** За сколько полных календарных месяцев считать метрики на человека. null — период короче месяца. */
const FULL_MONTHS: Record<MetricPeriod, number | null> = {
  today: null,
  yesterday: null,
  week: null,
  month: 1,
  quarter: 3,
  year: 12,
};

/** Сколько-то полных дней до вчера включительно и столько же дней перед ними. */
export function getPeriodRange(
  period: MetricPeriod,
  today: string,
): { current: DateRange; previous: DateRange | null } {
  if (period === "today") return { current: { from: today, to: today }, previous: null };
  const days = FULL_DAYS[period];
  return {
    current: { from: shiftIsoDate(today, -days), to: shiftIsoDate(today, -1) },
    previous: { from: shiftIsoDate(today, -2 * days), to: shiftIsoDate(today, -days - 1) },
  };
}

/** Первое число месяца, который был `monthsAgo` месяцев назад. */
export function getMonthStart(today: string, monthsAgo: number): string {
  const [year, month] = today.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 - monthsAgo, 1)).toISOString().slice(0, 10);
}

export type MonthRanges = { months: number; current: DateRange; previous: DateRange };

/** Последние полные календарные месяцы: людей мы знаем только помесячно (ADR 0019). */
export function getMonthRanges(period: MetricPeriod, today: string): MonthRanges | null {
  const months = FULL_MONTHS[period];
  if (months === null) return null;
  const rangeEndingBefore = (monthsAgo: number): DateRange => ({
    from: getMonthStart(today, monthsAgo + months),
    to: shiftIsoDate(getMonthStart(today, monthsAgo), -1),
  });
  return { months, current: rangeEndingBefore(0), previous: rangeEndingBefore(months) };
}
