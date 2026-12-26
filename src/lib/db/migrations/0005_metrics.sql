CREATE TYPE "public"."metric_name" AS ENUM('payment_conversion');--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'metric_drop';--> statement-breakpoint
ALTER TYPE "public"."proposal_action" ADD VALUE 'raise_priority';--> statement-breakpoint
ALTER TYPE "public"."proposal_stale_reason" ADD VALUE 'priority_changed';--> statement-breakpoint
CREATE TABLE "metric_values" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"metric" "metric_name" NOT NULL,
	"value" numeric(5, 2) NOT NULL,
	"week_start" date NOT NULL,
	CONSTRAINT "metric_values_metric_week_unique" UNIQUE("metric","week_start"),
	CONSTRAINT "metric_values_percent" CHECK ("metric_values"."value" between 0 and 100),
	CONSTRAINT "metric_values_week_starts_on_monday" CHECK (extract(isodow from "metric_values"."week_start") = 1)
);
--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "dedupe_key" text;--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_recipient_dedupe_key_idx" ON "notifications" USING btree ("recipient_id","dedupe_key");