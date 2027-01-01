import { sql } from "drizzle-orm";
import { bigint, check, date, integer, pgEnum, pgTable, unique } from "drizzle-orm/pg-core";

import { baseColumns } from "@/lib/db/columns";
import { METRIC_PRODUCTS, MONITORED_METRIC_KEYS } from "@/modules/metrics/types";

export const metricProduct = pgEnum("metric_product", METRIC_PRODUCTS);
export const monitoredMetric = pgEnum("monitored_metric", MONITORED_METRIC_KEYS);

/**
 * Счётчики продукта за день (ADR 0019). Храним количества, а не проценты: доли за любой период
 * считаются из сумм, а среднее из дневных процентов было бы неверным.
 */
export const productDailyStats = pgTable(
  "product_daily_stats",
  {
    ...baseColumns,
    product: metricProduct("product").notNull(),
    day: date("day").notNull(),
    /** Открыли экран → отправили операцию → она прошла. */
    openedCount: integer("opened_count").notNull(),
    submittedCount: integer("submitted_count").notNull(),
    succeededCount: integer("succeeded_count").notNull(),
    /** Сумма успешных операций, целые рубли. */
    amountRub: bigint("amount_rub", { mode: "number" }).notNull(),
    /** Возвраты по операциям этого дня. Только у платежей. */
    refundedCount: integer("refunded_count"),
    /** Зачислены за минуту. Только у переводов. */
    fastCreditedCount: integer("fast_credited_count"),
  },
  (table) => [
    unique("product_daily_stats_product_day_unique").on(table.product, table.day),
    check(
      "product_daily_stats_funnel",
      sql`0 <= ${table.succeededCount} and ${table.succeededCount} <= ${table.submittedCount} and ${table.submittedCount} <= ${table.openedCount}`,
    ),
    check("product_daily_stats_amount", sql`${table.amountRub} >= 0`),
    check(
      "product_daily_stats_own_metric",
      sql`case ${table.product}
        when 'payments' then ${table.fastCreditedCount} is null and ${table.refundedCount} is not null and ${table.refundedCount} between 0 and ${table.succeededCount}
        else ${table.refundedCount} is null and ${table.fastCreditedCount} is not null and ${table.fastCreditedCount} between 0 and ${table.succeededCount}
      end`,
    ),
  ],
);

/**
 * Сколько разных людей открыли экран продукта за календарный месяц. Отдельно от дней:
 * один человек заходит в разные дни, поэтому людей по дням складывать нельзя.
 */
export const productMonthlyAudience = pgTable(
  "product_monthly_audience",
  {
    ...baseColumns,
    product: metricProduct("product").notNull(),
    /** Первое число месяца. */
    monthStart: date("month_start").notNull(),
    activePeople: integer("active_people").notNull(),
  },
  (table) => [
    unique("product_monthly_audience_product_month_unique").on(table.product, table.monthStart),
    check("product_monthly_audience_first_day", sql`extract(day from ${table.monthStart}) = 1`),
    check("product_monthly_audience_people", sql`${table.activePeople} >= 0`),
  ],
);

export type NewProductDailyStats = typeof productDailyStats.$inferInsert;
export type NewProductMonthlyAudience = typeof productMonthlyAudience.$inferInsert;
