CREATE TYPE "public"."monitored_metric" AS ENUM('conversion', 'failed', 'refunded', 'fastCredited');--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD COLUMN "anomaly_product" "metric_product";--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD COLUMN "anomaly_metric" "monitored_metric";--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD COLUMN "anomaly_day" date;--> statement-breakpoint
CREATE UNIQUE INDEX "knowledge_entries_anomaly_unique" ON "knowledge_entries" USING btree ("anomaly_product","anomaly_metric","anomaly_day") WHERE "knowledge_entries"."deleted_at" is null;--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD CONSTRAINT "knowledge_entries_anomaly_complete" CHECK (num_nonnulls("knowledge_entries"."anomaly_product", "knowledge_entries"."anomaly_metric", "knowledge_entries"."anomaly_day") = 0
        or (num_nonnulls("knowledge_entries"."anomaly_product", "knowledge_entries"."anomaly_metric", "knowledge_entries"."anomaly_day") = 3
          and "knowledge_entries"."type"::text = 'case'));