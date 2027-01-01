import { fillTemplate } from "@/lib/fill-template";
import { formatDueDate, formatNumber } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { AnomalyRef, MetricCheck } from "@/modules/metrics/types";

const t = messages.MetricAnomaly;

/** «Платежи, конверсия: 51% вместо обычных 61,8%» — одинаково в баннере и в уведомлении. */
export function describeAnomaly({ product, key, value, usual }: MetricCheck): string {
  return fillTemplate(t.line, {
    product: messages.ProductMetrics.products[product],
    metric: t.metrics[key],
    value: formatNumber(value),
    usual: formatNumber(usual),
  });
}

/** «Платежи, конверсия, 14 дек.» — о какой аномалии речь, без цифр. */
export const describeAnomalyRef = ({ product, key, day }: AnomalyRef): string =>
  fillTemplate(t.ref, {
    product: messages.ProductMetrics.products[product],
    metric: t.metrics[key],
    day: formatDueDate(day),
  });
