import { getWeekStart, shiftIsoDate } from "@/lib/date";
import { buildTrend } from "@/modules/metrics/trend";
import { checkMetrics, DAYS_TO_CHECK } from "@/modules/metrics/anomaly";
import { explainFunnel } from "@/modules/metrics/funnel";
import {
  getMonthRanges,
  getPeriodRange,
  type DateRange,
  type MetricPeriod,
} from "@/modules/metrics/period";
import {
  calculatePersonMetrics,
  calculateProductMetrics,
  countDays,
  type MonthTotals,
} from "@/modules/metrics/product-metrics";
import {
  selectAudienceTotals,
  selectDailyTotals,
  selectLatestDailyConversion,
  selectPeriodTotals,
} from "@/modules/metrics/repository";
import {
  METRIC_PRODUCTS,
  type AnomalyRef,
  type ExplainedAnomaly,
  type MetricCheck,
  type MetricProduct,
  type MetricTrend,
  type ProductMetricsReport,
} from "@/modules/metrics/types";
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

/** Суммы и число людей за полные месяцы — отдельно для каждого продукта. */
async function loadMonths(range: DateRange): Promise<(product: MetricProduct) => MonthTotals> {
  const [totals, audience] = await Promise.all([
    selectPeriodTotals(range),
    selectAudienceTotals(range),
  ]);
  return (product) => {
    const people = audience.find((row) => row.product === product);
    return {
      totals: totals.find((row) => row.product === product) ?? null,
      people: people?.people ?? 0,
      months: people?.months ?? 0,
    };
  };
}

/** Метрики на человека по продуктам. null — период короче месяца. */
async function loadPersonMetrics(period: MetricPeriod, today: string) {
  const ranges = getMonthRanges(period, today);
  if (ranges === null) return null;
  const [current, previous] = await Promise.all([
    loadMonths(ranges.current),
    loadMonths(ranges.previous),
  ]);
  return {
    months: ranges.current,
    forProduct: (product: MetricProduct) =>
      calculatePersonMetrics(ranges, current(product), previous(product)),
  };
}

/**
 * Метрики продуктов за период и изменение к такому же прошлому отрезку (ADR 0019).
 * Если в одном из отрезков не хватает дней, изменения нет: сравнение было бы нечестным.
 */
export async function getProductMetrics(
  period: MetricPeriod,
  today: string,
): Promise<ProductMetricsReport> {
  const { current: range, previous } = getPeriodRange(period, today);
  const totalDays = countDays(range);
  const [current, before, person] = await Promise.all([
    selectPeriodTotals(range),
    previous === null ? [] : selectPeriodTotals(previous),
    loadPersonMetrics(period, today),
  ]);

  const products = METRIC_PRODUCTS.map((product) => {
    const totals = current.find((row) => row.product === product);
    const past = before.find((row) => row.product === product);
    const comparable = totals?.days === totalDays && past?.days === totalDays;
    return {
      product,
      days: totals?.days ?? 0,
      metrics: totals
        ? calculateProductMetrics(product, totals, comparable && past ? past : null)
        : [],
      perPerson: person?.forProduct(product) ?? null,
    };
  });
  return { period, range, totalDays, previous, months: person?.months ?? null, products };
}

const loadDaysToCheck = (today: string) =>
  selectDailyTotals({
    from: shiftIsoDate(today, -DAYS_TO_CHECK),
    to: shiftIsoDate(today, -1),
  });

/** Последний полный день каждой метрики и её обычный уровень (ADR 0020). */
export async function getMetricChecks(today: string): Promise<MetricCheck[]> {
  return checkMetrics(await loadDaysToCheck(today), today);
}

/**
 * Была ли в этот день аномалия. Считаем так, как её увидели на следующий день,
 * поэтому ответ не меняется, когда приходят новые данные.
 */
export async function wasAnomaly({ product, key, day }: AnomalyRef): Promise<boolean> {
  const checks = await getMetricChecks(shiftIsoDate(day, 1));
  return checks.some(
    (check) =>
      check.isAnomaly && check.product === product && check.key === key && check.day === day,
  );
}

/** Те же проверки, а для аномалий — ещё и шаг воронки, на котором потеря (ADR 0021). */
export async function getExplainedAnomalies(
  today: string,
): Promise<{ checks: MetricCheck[]; anomalies: ExplainedAnomaly[] }> {
  const days = await loadDaysToCheck(today);
  const checks = checkMetrics(days, today);
  const anomalies = checks
    .filter(({ isAnomaly }) => isAnomaly)
    .map((check) => ({ check, funnel: explainFunnel(days, check) }));
  return { checks, anomalies };
}
