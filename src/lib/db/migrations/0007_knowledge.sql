CREATE TYPE "public"."knowledge_entry_type" AS ENUM('decision', 'research', 'metric', 'agreement');--> statement-breakpoint
CREATE TYPE "public"."knowledge_link_type" AS ENUM('based_on', 'affects', 'relates_to');--> statement-breakpoint
ALTER TYPE "public"."audit_entity_type" ADD VALUE 'knowledge_entry';--> statement-breakpoint
ALTER TYPE "public"."audit_entity_type" ADD VALUE 'knowledge_link';--> statement-breakpoint
CREATE TABLE "knowledge_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"title" text NOT NULL,
	"type" "knowledge_entry_type" NOT NULL,
	"body" text NOT NULL,
	"author_id" uuid NOT NULL,
	CONSTRAINT "knowledge_entries_title_length" CHECK (char_length("knowledge_entries"."title") between 1 and 120),
	CONSTRAINT "knowledge_entries_body_length" CHECK (char_length("knowledge_entries"."body") between 1 and 10000)
);
--> statement-breakpoint
CREATE TABLE "knowledge_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"type" "knowledge_link_type" NOT NULL,
	"source_entry_id" uuid NOT NULL,
	"target_entry_id" uuid,
	"target_task_id" uuid,
	"target_agent_id" uuid,
	CONSTRAINT "knowledge_links_one_target" CHECK (num_nonnulls("knowledge_links"."target_entry_id", "knowledge_links"."target_task_id", "knowledge_links"."target_agent_id") = 1),
	CONSTRAINT "knowledge_links_not_self" CHECK ("knowledge_links"."source_entry_id" <> "knowledge_links"."target_entry_id")
);
--> statement-breakpoint
ALTER TABLE "knowledge_entries" ADD CONSTRAINT "knowledge_entries_author_id_team_members_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_links" ADD CONSTRAINT "knowledge_links_source_entry_id_knowledge_entries_id_fk" FOREIGN KEY ("source_entry_id") REFERENCES "public"."knowledge_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_links" ADD CONSTRAINT "knowledge_links_target_entry_id_knowledge_entries_id_fk" FOREIGN KEY ("target_entry_id") REFERENCES "public"."knowledge_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_links" ADD CONSTRAINT "knowledge_links_target_task_id_tasks_id_fk" FOREIGN KEY ("target_task_id") REFERENCES "public"."tasks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_links" ADD CONSTRAINT "knowledge_links_target_agent_id_agents_id_fk" FOREIGN KEY ("target_agent_id") REFERENCES "public"."agents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "knowledge_entries_type_idx" ON "knowledge_entries" USING btree ("type");--> statement-breakpoint
CREATE UNIQUE INDEX "knowledge_links_entry_unique" ON "knowledge_links" USING btree (least("source_entry_id", "target_entry_id"),greatest("source_entry_id", "target_entry_id"),"type") WHERE "knowledge_links"."deleted_at" is null and "knowledge_links"."target_entry_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "knowledge_links_task_unique" ON "knowledge_links" USING btree ("source_entry_id","target_task_id","type") WHERE "knowledge_links"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "knowledge_links_agent_unique" ON "knowledge_links" USING btree ("source_entry_id","target_agent_id","type") WHERE "knowledge_links"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "knowledge_links_target_entry_idx" ON "knowledge_links" USING btree ("target_entry_id");--> statement-breakpoint
CREATE INDEX "knowledge_links_target_task_idx" ON "knowledge_links" USING btree ("target_task_id");--> statement-breakpoint
CREATE INDEX "knowledge_links_target_agent_idx" ON "knowledge_links" USING btree ("target_agent_id");