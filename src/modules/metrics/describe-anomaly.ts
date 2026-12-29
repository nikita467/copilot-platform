import { fillTemplate } from "@/lib/fill-template";
import { formatNumber } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { MetricCheck } from "@/modules/metrics/types";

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
