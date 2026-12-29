import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";
import { METRIC_PERIODS, type MetricPeriod } from "@/modules/metrics/period";

const t = messages.ProductMetrics;

type PeriodSwitcherProps = {
  current: MetricPeriod;
  /** Адрес страницы с нужным периодом — передаёт страница, чтобы компонент не знал про маршруты. */
  hrefFor: (period: MetricPeriod) => string;
};

/** Выбор периода. Это ссылки: период живёт в адресе. Выбранный помечен aria-current. */
export function PeriodSwitcher({ current, hrefFor }: PeriodSwitcherProps) {
  return (
    <nav aria-label={t.periodLabel}>
      <ul className="flex flex-wrap gap-2">
        {METRIC_PERIODS.map((period) => {
          const active = period === current;
          return (
            <li key={period}>
              <Link
                href={hrefFor(period)}
                aria-current={active ? "true" : undefined}
                scroll={false}
                className={buttonVariants({
                  variant: active ? "secondary" : "outline",
                  size: "sm",
                })}
              >
                {t.periods[period]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
