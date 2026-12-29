import { z } from "zod";

import { DEFAULT_METRIC_PERIOD, METRIC_PERIODS, type MetricPeriod } from "@/modules/metrics/period";

export type RawSearchParams = Record<string, string | string[] | undefined>;

/** Адрес /dashboard?period=… может набрать кто угодно: неверный период — «Неделя». */
const periodSchema = z.enum(METRIC_PERIODS).catch(DEFAULT_METRIC_PERIOD);

export function parsePeriod(searchParams: RawSearchParams): MetricPeriod {
  return periodSchema.parse(searchParams.period);
}

/** Период по умолчанию в адрес не пишем. */
export function buildDashboardHref(period: MetricPeriod): string {
  return period === DEFAULT_METRIC_PERIOD ? "/dashboard" : `/dashboard?period=${period}`;
}
