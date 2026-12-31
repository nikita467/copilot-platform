import { shiftIsoDate } from "@/lib/date";
import { calculateProductMetrics } from "@/modules/metrics/product-metrics";
import {
  METRIC_PRODUCTS,
  type DailyTotals,
  type MetricCheck,
  type MetricProduct,
  type MonitoredMetricKey,
} from "@/modules/metrics/types";

// Правило аномалии (ADR 0020). Чистые функции: без базы, их легко проверить тестами.

/** Сколько прошлых недель показывают обычный уровень и сколько из них обязательно нужны. */
const HISTORY_WEEKS = 8;
const MIN_HISTORY = 6;

/** Последний день с данными ищем за неделю: о более старом сообщать поздно. */
const MAX_AGE_DAYS = 7;

/** Столько дней до сегодня надо прочитать для проверки. */
export const DAYS_TO_CHECK = MAX_AGE_DAYS + HISTORY_WEEKS * 7;

/** Обычный разброс: медиана отклонений, приведённая к стандартному отклонению, и три таких шага. */
const MAD_TO_DEVIATION = 1.4826;
const DEVIATIONS = 3;

type Rule = {
  /** В какую сторону метрика ухудшается. Об улучшении не сообщаем. */
  worse: "down" | "up";
  /** Меньшее отклонение незаметно по размеру, даже если разброс совсем мал. */
  minPoints: (usual: number) => number;
};

// Отказы и возвраты сами малы: 4% → 4,9% — это уже на четверть больше, поэтому порог от уровня.
const RULES: Record<MonitoredMetricKey, Rule> = {
  conversion: { worse: "down", minPoints: () => 3 },
  failed: { worse: "up", minPoints: (usual) => usual * 0.2 },
  refunded: { worse: "up", minPoints: (usual) => usual * 0.2 },
  fastCredited: { worse: "down", minPoints: () => 3 },
};

const isMonitored = (key: string): key is MonitoredMetricKey => key in RULES;

const round = (value: number) => Number(value.toFixed(1)) + 0;

export function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Те же дни недели за прошлые недели, по которым считается обычный уровень. */
export const getUsualHistory = (day: string): string[] =>
  Array.from({ length: HISTORY_WEEKS }, (_, week) => shiftIsoDate(day, -7 * (week + 1)));

/** Насколько можно отклониться от `usual`, оставаясь в пределах обычного. */
function getTolerance(history: number[], usual: number, rule: Rule): number {
  const spread = median(history.map((value) => Math.abs(value - usual)));
  return Math.max(rule.minPoints(usual), DEVIATIONS * MAD_TO_DEVIATION * spread);
}

function checkProduct(product: MetricProduct, days: DailyTotals[], today: string): MetricCheck[] {
  const byDay = new Map(
    days.filter((row) => row.product === product).map((row) => [row.day, row] as const),
  );
  const day = [...byDay.keys()]
    .filter((date) => date < today && date >= shiftIsoDate(today, -MAX_AGE_DAYS))
    .toSorted()
    .at(-1);
  if (day === undefined) return [];

  const valuesOn = (date: string) => {
    const totals = byDay.get(date);
    const metrics = totals ? calculateProductMetrics(product, totals, null) : [];
    return new Map(metrics.map(({ key, value }) => [key, value]));
  };
  // Тот же день недели: выходные и будни отличаются и без всяких аномалий.
  const past = getUsualHistory(day).map(valuesOn);

  return [...valuesOn(day)].flatMap(([key, value]): MetricCheck[] => {
    if (!isMonitored(key) || value === null) return [];
    const history = past.flatMap((values) => values.get(key) ?? []);
    if (history.length < MIN_HISTORY) {
      return [{ product, key, day, value, usual: null, change: null, isAnomaly: false }];
    }
    const rule = RULES[key];
    const usual = median(history);
    const worsening = rule.worse === "down" ? usual - value : value - usual;
    return [
      {
        product,
        key,
        day,
        value,
        usual: round(usual),
        // Разница показанных чисел, чтобы на экране всё сходилось.
        change: round(value - round(usual)),
        isAnomaly: worsening > getTolerance(history, usual, rule),
      },
    ];
  });
}

/**
 * Сравнивает последний полный день каждого продукта с медианой тех же дней недели за восемь недель.
 * Сегодня не входит: день не закончился. Продукта без свежих данных в ответе нет.
 */
export function checkMetrics(days: DailyTotals[], today: string): MetricCheck[] {
  return METRIC_PRODUCTS.flatMap((product) => checkProduct(product, days, today));
}
