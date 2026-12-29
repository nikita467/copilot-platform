import { Suspense } from "react";

import { PeriodSwitcher } from "@/components/shared/product-metrics/period-switcher";
import { ProductMetrics } from "@/components/shared/product-metrics/product-metrics";
import { CardSkeleton } from "@/components/shared/skeletons";
import messages from "@/messages/ru.json";
import type { MetricPeriod } from "@/modules/metrics/period";
import { tourBlock } from "@/modules/tour/steps";

import { loadProductMetrics } from "./controller";
import { buildDashboardHref, parsePeriod, type RawSearchParams } from "./query";

const t = messages.ProductMetrics;

async function MetricsForPeriod({ period }: { period: MetricPeriod }) {
  return <ProductMetrics report={await loadProductMetrics(period)} />;
}

/**
 * Метрики продуктов с выбором периода. Переключатель виден сразу, а key у Suspense показывает
 * скелетон при смене периода, а не старые цифры. Ошибка — общий error.tsx.
 */
export async function ProductMetricsSection({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const period = parsePeriod(await searchParams);
  return (
    <section
      aria-labelledby="product-metrics-title"
      className="flex flex-col gap-4"
      {...tourBlock("conversion")}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div>
          <h2 id="product-metrics-title" className="text-base font-semibold">
            {t.title}
          </h2>
          <p className="text-sm text-muted-foreground">{t.demo}</p>
        </div>
        <PeriodSwitcher current={period} hrefFor={buildDashboardHref} />
      </div>
      <Suspense key={period} fallback={<ProductMetricsSkeleton />}>
        <MetricsForPeriod period={period} />
      </Suspense>
    </section>
  );
}

/** Та же сетка, что и у карточек, чтобы страница не прыгала. */
export function ProductMetricsSkeleton() {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <CardSkeleton className="h-72" />
      <CardSkeleton className="h-72" />
    </div>
  );
}
