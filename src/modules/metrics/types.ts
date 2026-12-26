/**
 * Метрики продукта. Из этого списка строится enum metric_name в schema.ts.
 * Файл нарочно без импортов базы: его используют чистые функции и компоненты.
 */
export const METRICS = ["payment_conversion"] as const;
export type MetricName = (typeof METRICS)[number];

/** Значение за неделю: проценты и понедельник недели (YYYY-MM-DD). */
export type MetricPoint = { value: number; weekStart: string };

export type MetricTrend = {
  latest: MetricPoint;
  /** Значение ровно неделей раньше. null — сравнивать не с чем. */
  previous: MetricPoint | null;
  /** Изменение к прошлой неделе в процентных пунктах: −11. */
  change: number | null;
};

/** Найденное падение: с какого значения, до какого и на какой неделе. */
export type MetricDrop = { from: number; to: number; points: number; weekStart: string };
