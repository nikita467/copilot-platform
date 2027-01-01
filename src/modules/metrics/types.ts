import type { DateRange, MetricPeriod } from "@/modules/metrics/period";

/**
 * Метрики продуктов. Из этого списка строится enum metric_product в schema.ts.
 * Файл нарочно без импортов базы: его используют чистые функции и компоненты.
 */
export const METRIC_PRODUCTS = ["payments", "transfers"] as const;
export type MetricProduct = (typeof METRIC_PRODUCTS)[number];

/** Начало и конец воронки за день (YYYY-MM-DD): открыли экран и успешно завершили. */
export type DailyConversion = { day: string; opened: number; succeeded: number };

/** Значение за неделю: проценты и понедельник недели (YYYY-MM-DD). */
export type MetricPoint = { value: number; weekStart: string };

export type MetricTrend = {
  latest: MetricPoint;
  /** Значение ровно неделей раньше. null — сравнивать не с чем. */
  previous: MetricPoint | null;
  /** Изменение к прошлой неделе в процентных пунктах: −11. */
  change: number | null;
};

/** За какими метриками следим. Только доли: количество за оборвавшийся день дало бы ложную тревогу. */
export const MONITORED_METRIC_KEYS = ["conversion", "failed", "refunded", "fastCredited"] as const;
export type MonitoredMetricKey = (typeof MONITORED_METRIC_KEYS)[number];

/** Последний полный день метрики рядом с её обычным уровнем, в процентах (ADR 0020). */
export type MetricCheck = {
  product: MetricProduct;
  key: MonitoredMetricKey;
  day: string;
  value: number;
  /** Медиана тех же дней недели. null — истории мало, сравнивать не с чем. */
  usual: number | null;
  /** Отличие от обычного уровня в процентных пунктах. */
  change: number | null;
  /** Метрика хуже обычного сильнее, чем обычно колеблется. */
  isAnomaly: boolean;
};

/** Какая это аномалия: метрика продукта за один день. */
export type AnomalyRef = Pick<MetricCheck, "product" | "key" | "day">;

/** Шаги воронки: открыли экран → отправили операцию → она прошла. */
export type FunnelStep = "submitted" | "succeeded";

/** Где потеря (ADR 0021). Доли — в процентах от предыдущего шага. */
export type FunnelLoss = {
  steps: {
    step: FunnelStep;
    value: number;
    usual: number;
    /** Сколько пунктов конверсии потеряно на этом шаге. Меньше нуля — шаг стал лучше. */
    lost: number;
  }[];
  /** Шаг с самой большой потерей. */
  main: FunnelStep;
};

export type ExplainedAnomaly = { check: MetricCheck; funnel: FunnelLoss | null };

/** Суммы за период. `days` — за сколько дней есть данные. */
export type PeriodTotals = {
  days: number;
  opened: number;
  submitted: number;
  succeeded: number;
  amountRub: number;
  refunded: number;
  fastCredited: number;
};

export type DailyTotals = { product: MetricProduct; day: string } & PeriodTotals;

export type ProductMetricKey =
  "conversion" | "failed" | "operations" | "amount" | "averageAmount" | "refunded" | "fastCredited";
export type PersonMetricKey = "openingsPerPerson" | "operationsPerPerson";
export type AnyMetricKey = ProductMetricKey | PersonMetricKey;

/** Доли — в процентах, их изменение — в процентных пунктах; остальное изменение — в процентах. */
export type MetricValue<Key = AnyMetricKey> = {
  key: Key;
  /** null — посчитать нельзя: например, не было ни одного открытия. */
  value: number | null;
  /** null — сравнить не с чем. */
  change: number | null;
};

export type ProductMetrics = {
  product: MetricProduct;
  /** За сколько дней периода есть данные. 0 — данных нет, метрик тоже. */
  days: number;
  metrics: MetricValue<ProductMetricKey>[];
  /** На активного человека в месяц. null — период короче месяца. */
  perPerson: MetricValue<PersonMetricKey>[] | null;
};

export type ProductMetricsReport = {
  period: MetricPeriod;
  range: DateRange;
  totalDays: number;
  /** null — сравнения нет: сегодняшний день не закончился. */
  previous: DateRange | null;
  /** За какие полные месяцы посчитаны метрики на человека. */
  months: DateRange | null;
  products: ProductMetrics[];
};
