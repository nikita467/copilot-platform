import { StatCard } from "@/components/shared/stat-card/stat-card";
import messages from "@/messages/ru.json";
import { describeConversionPeriod } from "@/modules/metrics/describe-period";
import type { MetricTrend } from "@/modules/metrics/types";

const t = messages.Dashboard;

/** Карточка «Конверсия оплаты» в отчёте. */
export function ConversionCard({ trend }: { trend: MetricTrend }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <StatCard
        label={t.conversion}
        value={trend.latest.value}
        unit="percent"
        change={trend.change ?? undefined}
        note={describeConversionPeriod(trend)}
      />
    </div>
  );
}
