import { and, between, count, desc, eq, isNull, lt, sql, sum } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import type { DateRange } from "@/modules/metrics/period";
import { productDailyStats, productMonthlyAudience } from "@/modules/metrics/schema";
import type {
  DailyConversion,
  DailyTotals,
  MetricProduct,
  PeriodTotals,
} from "@/modules/metrics/types";

// Запросы к таблицам метрик — только здесь. Удалённые (deleted_at) не возвращаются.

/** Последние `limit` дней с данными до дня `before` (сам он не входит), новые сверху. */
export async function selectLatestDailyConversion(
  product: MetricProduct,
  before: string,
  limit: number,
): Promise<DailyConversion[]> {
  return getDb()
    .select({
      day: productDailyStats.day,
      opened: productDailyStats.openedCount,
      succeeded: productDailyStats.succeededCount,
    })
    .from(productDailyStats)
    .where(
      and(
        eq(productDailyStats.product, product),
        lt(productDailyStats.day, before),
        isNull(productDailyStats.deletedAt),
      ),
    )
    .orderBy(desc(productDailyStats.day))
    .limit(limit);
}

/** Суммы за период по продуктам. Продукта без данных в ответе нет. */
export async function selectPeriodTotals({
  from,
  to,
}: DateRange): Promise<({ product: MetricProduct } & PeriodTotals)[]> {
  const t = productDailyStats;
  return getDb()
    .select({
      product: t.product,
      days: count(),
      opened: sum(t.openedCount).mapWith(Number),
      submitted: sum(t.submittedCount).mapWith(Number),
      succeeded: sum(t.succeededCount).mapWith(Number),
      amountRub: sum(t.amountRub).mapWith(Number),
      // У чужого продукта колонка пустая, и сумма была бы null.
      refunded: sql`coalesce(sum(${t.refundedCount}), 0)`.mapWith(Number),
      fastCredited: sql`coalesce(sum(${t.fastCreditedCount}), 0)`.mapWith(Number),
    })
    .from(t)
    .where(and(between(t.day, from, to), isNull(t.deletedAt)))
    .groupBy(t.product);
}

/** Активные люди по месяцам, сложенные вместе: нужны для среднего «на человека в месяц». */
export async function selectAudienceTotals({
  from,
  to,
}: DateRange): Promise<{ product: MetricProduct; people: number; months: number }[]> {
  const t = productMonthlyAudience;
  return getDb()
    .select({ product: t.product, people: sum(t.activePeople).mapWith(Number), months: count() })
    .from(t)
    .where(and(between(t.monthStart, from, to), isNull(t.deletedAt)))
    .groupBy(t.product);
}

/** Суммы по каждому дню отрезка и продукту. */
export async function selectDailyTotals({ from, to }: DateRange): Promise<DailyTotals[]> {
  const t = productDailyStats;
  const rows = await getDb()
    .select({
      product: t.product,
      day: t.day,
      opened: t.openedCount,
      submitted: t.submittedCount,
      succeeded: t.succeededCount,
      amountRub: t.amountRub,
      refunded: t.refundedCount,
      fastCredited: t.fastCreditedCount,
    })
    .from(t)
    .where(and(between(t.day, from, to), isNull(t.deletedAt)));
  return rows.map((row) => ({
    ...row,
    days: 1,
    refunded: row.refunded ?? 0,
    fastCredited: row.fastCredited ?? 0,
  }));
}
