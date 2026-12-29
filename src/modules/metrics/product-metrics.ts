import { daysBetween } from "@/lib/date";
import type { DateRange } from "@/modules/metrics/period";
import type {
  MetricProduct,
  MetricValue,
  PeriodTotals,
  PersonMetricKey,
  ProductMetricKey,
} from "@/modules/metrics/types";

// Расчёт метрик продукта из сумм за период. Чистые функции: без базы, их легко проверить тестами.

const divide = (part: number, whole: number) => (whole === 0 ? null : part / whole);

/** `+ 0` убирает минус у нуля: иначе «−0» считалось бы падением. */
const round = (value: number, digits: number) => Number(value.toFixed(digits)) + 0;

export const countDays = ({ from, to }: DateRange) => daysBetween(from, to) + 1;

/** Доля в процентах; изменение — разница показанных чисел в процентных пунктах. */
function toShare<Key>(
  key: Key,
  part: (totals: PeriodTotals) => number,
  whole: (totals: PeriodTotals) => number,
) {
  return (current: PeriodTotals, previous: PeriodTotals | null): MetricValue<Key> => {
    const percent = (totals: PeriodTotals) => {
      const share = divide(part(totals), whole(totals));
      return share === null ? null : round(share * 100, 1);
    };
    const value = percent(current);
    const before = previous && percent(previous);
    const change = value === null || before === null ? null : round(value - before, 1);
    return { key, value, change };
  };
}

/** Количество или сумма; изменение — в процентах к прошлому значению. */
export function toAmount<Key>(
  key: Key,
  value: number | null,
  before: number | null,
): MetricValue<Key> {
  const ratio = value === null || before === null ? null : divide(value - before, before);
  return { key, value, change: ratio === null ? null : round(ratio * 100, 1) };
}

const conversion = toShare(
  "conversion" as const,
  (totals) => totals.succeeded,
  (totals) => totals.opened,
);
const failed = toShare(
  "failed" as const,
  (totals) => totals.submitted - totals.succeeded,
  (totals) => totals.submitted,
);
const refunded = toShare(
  "refunded" as const,
  (totals) => totals.refunded,
  (totals) => totals.succeeded,
);
const fastCredited = toShare(
  "fastCredited" as const,
  (totals) => totals.fastCredited,
  (totals) => totals.succeeded,
);

/** Метрики за период. `previous` — null, если сравнивать не с чем. */
export function calculateProductMetrics(
  product: MetricProduct,
  current: PeriodTotals,
  previous: PeriodTotals | null,
): MetricValue<ProductMetricKey>[] {
  const average = (totals: PeriodTotals) => divide(totals.amountRub, totals.succeeded);
  const own = product === "payments" ? refunded : fastCredited;
  return [
    conversion(current, previous),
    failed(current, previous),
    toAmount("operations", current.succeeded, previous?.succeeded ?? null),
    toAmount("amount", current.amountRub, previous?.amountRub ?? null),
    toAmount("averageAmount", average(current), previous && average(previous)),
    own(current, previous),
  ];
}

export type MonthTotals = { totals: PeriodTotals | null; people: number; months: number };

/**
 * В среднем на одного активного человека в месяц. Месяц без части дней или без числа людей
 * занизил бы среднее, поэтому неполные месяцы — null.
 */
export function calculatePersonMetrics(
  { months, current, previous }: { months: number; current: DateRange; previous: DateRange },
  now: MonthTotals,
  before: MonthTotals,
): MetricValue<PersonMetricKey>[] {
  const average = (range: DateRange, data: MonthTotals, field: "opened" | "succeeded") => {
    const complete = data.months === months && data.totals?.days === countDays(range);
    return complete && data.totals ? divide(data.totals[field], data.people) : null;
  };
  const metric = (key: PersonMetricKey, field: "opened" | "succeeded") =>
    toAmount(key, average(current, now, field), average(previous, before, field));
  return [metric("openingsPerPerson", "opened"), metric("operationsPerPerson", "succeeded")];
}
