import { and, desc, eq, isNull, lt } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import { productDailyStats } from "@/modules/metrics/schema";
import type { DailyConversion, MetricProduct } from "@/modules/metrics/types";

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
