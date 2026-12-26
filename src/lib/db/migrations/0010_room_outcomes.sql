CREATE TYPE "public"."room_outcome_kind" AS ENUM('task', 'knowledge_entry');--> statement-breakpoint
ALTER TYPE "public"."audit_entity_type" ADD VALUE 'room_outcome';--> statement-breakpoint
CREATE TABLE "room_outcomes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"room_id" uuid NOT NULL,
	"agenda_item_id" uuid,
	"retro_card_id" uuid,
	"kind" "room_outcome_kind" NOT NULL,
	"task_id" uuid,
	"knowledge_entry_id" uuid,
	"created_by_id" uuid NOT NULL,
	CONSTRAINT "room_outcomes_one_source" CHECK (num_nonnulls("room_outcomes"."agenda_item_id", "room_outcomes"."retro_card_id") = 1),
	CONSTRAINT "room_outcomes_target_matches_kind" CHECK (num_nonnulls("room_outcomes"."task_id", "room_outcomes"."knowledge_entry_id") = 1
        and ("room_outcomes"."kind" = 'task') = ("room_outcomes"."task_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "room_outcomes" ADD CONSTRAINT "room_outcomes_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_outcomes" ADD CONSTRAINT "room_outcomes_agenda_item_id_room_agenda_items_id_fk" FOREIGN KEY ("agenda_item_id") REFERENCES "public"."room_agenda_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_outcomes" ADD CONSTRAINT "room_outcomes_retro_card_id_room_retro_cards_id_fk" FOREIGN KEY ("retro_card_id") REFERENCES "public"."room_retro_cards"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_outcomes" ADD CONSTRAINT "room_outcomes_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_outcomes" ADD CONSTRAINT "room_outcomes_knowledge_entry_id_knowledge_entries_id_fk" FOREIGN KEY ("knowledge_entry_id") REFERENCES "public"."knowledge_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_outcomes" ADD CONSTRAINT "room_outcomes_created_by_id_team_members_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "room_outcomes_room_idx" ON "room_outcomes" USING btree ("room_id");--> statement-breakpoint
CREATE UNIQUE INDEX "room_outcomes_agenda_item_unique" ON "room_outcomes" USING btree ("agenda_item_id","kind") WHERE "room_outcomes"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "room_outcomes_retro_card_unique" ON "room_outcomes" USING btree ("retro_card_id","kind") WHERE "room_outcomes"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "room_outcomes_task_idx" ON "room_outcomes" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "room_outcomes_knowledge_entry_idx" ON "room_outcomes" USING btree ("knowledge_entry_id");