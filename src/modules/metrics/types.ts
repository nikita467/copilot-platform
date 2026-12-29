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

/** Найденное падение: с какого значения, до какого и на какой неделе. */
export type MetricDrop = { from: number; to: number; points: number; weekStart: string };
