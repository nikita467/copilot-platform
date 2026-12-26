import { shiftIsoDate } from "@/lib/date";
import { fillTemplate } from "@/lib/fill-template";
import { formatDueDate } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { MetricTrend } from "@/modules/metrics/types";

const t = messages.Dashboard;

/** За какую неделю значение и с чем его сравнивали: одинаково на странице и в PDF. */
export function describeConversionPeriod({ latest, change }: MetricTrend): string {
  return fillTemplate(change === null ? t.conversionNoPrevious : t.conversionPeriod, {
    from: formatDueDate(latest.weekStart),
    to: formatDueDate(shiftIsoDate(latest.weekStart, 6)),
  });
}
