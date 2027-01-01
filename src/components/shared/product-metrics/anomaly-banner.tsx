import { TriangleAlertIcon } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { formatDueDate, formatPoints } from "@/lib/format";
import messages from "@/messages/ru.json";
import { describeAnomaly, describeAnomalyRef } from "@/modules/metrics/describe-anomaly";
import type { MetricCheck } from "@/modules/metrics/types";

const t = messages.MetricAnomaly;

type AnomalyBannerProps = {
  /** Только аномалии. Пустой список — баннера нет. */
  anomalies: (MetricCheck & { caseId: string | null })[];
  /** Куда ведёт кнопка — передаёт страница, чтобы компонент не знал про маршруты. */
  href: string;
  linkText: string;
};

/** Предупреждение, что метрика хуже своего обычного уровня (ADR 0020). */
export function AnomalyBanner({ anomalies, href, linkText }: AnomalyBannerProps) {
  if (anomalies.length === 0) return null;
  return (
    <section
      aria-labelledby="metric-anomaly-title"
      className="flex flex-col gap-4 rounded-xl border border-warning/30 bg-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <TriangleAlertIcon aria-hidden className="mt-0.5 size-5 shrink-0 text-warning" />
        <div className="flex flex-col gap-1">
          <h2 id="metric-anomaly-title" className="text-base font-semibold text-heading">
            {t.title}
          </h2>
          <ul className="flex flex-col gap-1 text-sm">
            {anomalies.map((anomaly) => (
              <li key={`${anomaly.product}-${anomaly.key}`}>
                {describeAnomaly(anomaly)}
                {anomaly.change !== null && (
                  <span className="font-medium whitespace-nowrap">
                    {" "}
                    ({formatPoints(anomaly.change)})
                  </span>
                )}
                , {formatDueDate(anomaly.day)}
                {anomaly.caseId !== null && (
                  <>
                    {" "}
                    <Link
                      href={`/knowledge/${anomaly.caseId}`}
                      className="rounded-sm font-medium underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
                    >
                      {t.openCase}
                      {/* Ссылок может быть несколько: скринридеру нужно, о какой метрике эта. */}
                      <span className="sr-only">: {describeAnomalyRef(anomaly)}</span>
                    </Link>
                  </>
                )}
              </li>
            ))}
          </ul>
          <p className="text-sm">{t.explanation}</p>
        </div>
      </div>
      <Link
        href={href}
        className={buttonVariants({
          variant: "outline",
          className: "shrink-0 border-warning bg-card dark:border-warning dark:bg-card",
        })}
      >
        {linkText}
      </Link>
    </section>
  );
}
