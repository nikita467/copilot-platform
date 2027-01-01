ALTER TYPE "public"."knowledge_entry_type" ADD VALUE 'case';--> statement-breakpoint
ALTER TABLE "knowledge_entries" ALTER COLUMN "body" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD COLUMN "problem" text;--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD COLUMN "actions" text;--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD COLUMN "result" text;--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD CONSTRAINT "knowledge_entries_case_length" CHECK (char_length("knowledge_entries"."problem") between 1 and 5000
        and char_length("knowledge_entries"."actions") between 1 and 5000
        and char_length("knowledge_entries"."result") between 1 and 5000);--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD CONSTRAINT "knowledge_entries_content_matches_type" CHECK (case when "knowledge_entries"."type"::text = 'case'
        then "knowledge_entries"."body" is null and "knowledge_entries"."problem" is not null
        else "knowledge_entries"."body" is not null
          and num_nonnulls("knowledge_entries"."problem", "knowledge_entries"."actions", "knowledge_entries"."result") = 0
        end);