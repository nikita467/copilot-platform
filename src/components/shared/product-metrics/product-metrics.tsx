import { ChartLineIcon } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { ChangeLine } from "@/components/shared/stat-card/change-line";
import { Card, CardContent } from "@/components/ui/card";
import { fillTemplate } from "@/lib/fill-template";
import { formatDayRange, formatMonthRange } from "@/lib/format";
import messages from "@/messages/ru.json";
import type {
  MetricValue,
  ProductMetrics as Product,
  ProductMetricsReport,
} from "@/modules/metrics/types";

import { METRIC_VIEWS } from "./metric-view";

const t = messages.ProductMetrics;

function describeRange({ range, previous }: ProductMetricsReport): string {
  const current = formatDayRange(range.from, range.to);
  if (previous === null) return fillTemplate(t.rangeToday, { range: current });
  return fillTemplate(t.range, {
    range: current,
    previous: formatDayRange(previous.from, previous.to),
  });
}

/** Подпись, число и изменение. Каждая метрика — пара «термин — значение» для скринридера. */
function MetricList({ metrics }: { metrics: MetricValue[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
      {metrics.map(({ key, value, change }) => {
        const { format, unit, goodDirection } = METRIC_VIEWS[key];
        return (
          <div key={key} className="flex flex-col gap-1">
            <dt className="text-sm text-muted-foreground">{t.metrics[key]}</dt>
            <dd className="flex flex-col gap-1">
              <span className="text-2xl font-semibold tracking-tight text-heading tabular-nums">
                {format(value)}
              </span>
              {change !== null && (
                <ChangeLine change={change} unit={unit} goodDirection={goodDirection} />
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

type ProductCardProps = { product: Product; report: ProductMetricsReport };

function ProductCard({ product: { product, days, metrics, perPerson }, report }: ProductCardProps) {
  const { totalDays, months } = report;
  return (
    <Card>
      <CardContent className="flex flex-col gap-5">
        <h3 className="text-base font-semibold">{t.products[product]}</h3>
        {days === 0 ? (
          <p className="text-sm text-muted-foreground">{t.noPeriod}</p>
        ) : (
          <MetricList metrics={metrics} />
        )}
        {days > 0 && days < totalDays && (
          <p className="text-sm text-muted-foreground">
            {fillTemplate(t.partial, { days, total: totalDays })}
          </p>
        )}
        {perPerson && months && (
          <div className="flex flex-col gap-3 border-t pt-4">
            <div>
              <h4 className="text-sm font-semibold">{t.perPersonTitle}</h4>
              <p className="text-sm text-muted-foreground">
                {fillTemplate(t.perPersonNote, {
                  months: formatMonthRange(months.from, months.to),
                })}
              </p>
            </div>
            <MetricList metrics={perPerson} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Метрики платежей и переводов за выбранный период (ADR 0019). */
export function ProductMetrics({ report }: { report: ProductMetricsReport }) {
  if (report.products.every(({ days }) => days === 0)) {
    const title = report.period === "today" ? t.noToday : t.noPeriod;
    return <EmptyState icon={ChartLineIcon} title={title} description={t.noDataHint} />;
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{describeRange(report)}</p>
      <div className="grid gap-4 xl:grid-cols-2">
        {report.products.map((product) => (
          <ProductCard key={product.product} product={product} report={report} />
        ))}
      </div>
      {report.months === null && <p className="text-sm text-muted-foreground">{t.perPersonHint}</p>}
    </div>
  );
}
