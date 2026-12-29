CREATE TYPE "public"."metric_product" AS ENUM('payments', 'transfers');--> statement-breakpoint
CREATE TABLE "product_daily_stats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"product" "metric_product" NOT NULL,
	"day" date NOT NULL,
	"opened_count" integer NOT NULL,
	"submitted_count" integer NOT NULL,
	"succeeded_count" integer NOT NULL,
	"amount_rub" bigint NOT NULL,
	"refunded_count" integer,
	"fast_credited_count" integer,
	CONSTRAINT "product_daily_stats_product_day_unique" UNIQUE("product","day"),
	CONSTRAINT "product_daily_stats_funnel" CHECK (0 <= "product_daily_stats"."succeeded_count" and "product_daily_stats"."succeeded_count" <= "product_daily_stats"."submitted_count" and "product_daily_stats"."submitted_count" <= "product_daily_stats"."opened_count"),
	CONSTRAINT "product_daily_stats_amount" CHECK ("product_daily_stats"."amount_rub" >= 0),
	CONSTRAINT "product_daily_stats_own_metric" CHECK (case "product_daily_stats"."product"
        when 'payments' then "product_daily_stats"."fast_credited_count" is null and "product_daily_stats"."refunded_count" is not null and "product_daily_stats"."refunded_count" between 0 and "product_daily_stats"."succeeded_count"
        else "product_daily_stats"."refunded_count" is null and "product_daily_stats"."fast_credited_count" is not null and "product_daily_stats"."fast_credited_count" between 0 and "product_daily_stats"."succeeded_count"
      end)
);
--> statement-breakpoint
CREATE TABLE "product_monthly_audience" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"product" "metric_product" NOT NULL,
	"month_start" date NOT NULL,
	"active_people" integer NOT NULL,
	CONSTRAINT "product_monthly_audience_product_month_unique" UNIQUE("product","month_start"),
	CONSTRAINT "product_monthly_audience_first_day" CHECK (extract(day from "product_monthly_audience"."month_start") = 1),
	CONSTRAINT "product_monthly_audience_people" CHECK ("product_monthly_audience"."active_people" >= 0)
);
