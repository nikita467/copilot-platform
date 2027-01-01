ALTER TABLE "knowledge_entries" ADD COLUMN "reviewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD COLUMN "reviewed_by_id" uuid;--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD CONSTRAINT "knowledge_entries_reviewed_by_id_team_members_id_fk" FOREIGN KEY ("reviewed_by_id") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD CONSTRAINT "knowledge_entries_review_complete" CHECK (num_nonnulls("knowledge_entries"."reviewed_at", "knowledge_entries"."reviewed_by_id") in (0, 2));--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD CONSTRAINT "knowledge_entries_reviewed_case_filled" CHECK ("knowledge_entries"."reviewed_at" is null or "knowledge_entries"."type"::text <> 'case'
        or num_nonnulls("knowledge_entries"."actions", "knowledge_entries"."result") = 2);