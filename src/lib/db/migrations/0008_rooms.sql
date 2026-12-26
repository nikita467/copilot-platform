CREATE TYPE "public"."room_status" AS ENUM('open', 'closed');--> statement-breakpoint
CREATE TYPE "public"."room_type" AS ENUM('planning', 'retro', 'grooming');--> statement-breakpoint
ALTER TYPE "public"."audit_entity_type" ADD VALUE 'room';--> statement-breakpoint
ALTER TYPE "public"."audit_entity_type" ADD VALUE 'room_agenda_item';--> statement-breakpoint
ALTER TYPE "public"."audit_entity_type" ADD VALUE 'room_vote';--> statement-breakpoint
CREATE TABLE "room_agenda_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"room_id" uuid NOT NULL,
	"task_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"decision" text,
	"decision_hours" numeric(6, 1),
	"decided_at" timestamp with time zone,
	"decided_by_id" uuid,
	CONSTRAINT "room_agenda_items_position_positive" CHECK ("room_agenda_items"."position" > 0),
	CONSTRAINT "room_agenda_items_decision_length" CHECK (char_length("room_agenda_items"."decision") between 1 and 2000),
	CONSTRAINT "room_agenda_items_decision_hours_range" CHECK ("room_agenda_items"."decision_hours" > 0 and "room_agenda_items"."decision_hours" <= 999),
	CONSTRAINT "room_agenda_items_decision_complete" CHECK (num_nonnulls("room_agenda_items"."decision", "room_agenda_items"."decided_at", "room_agenda_items"."decided_by_id") in (0, 3)
        and ("room_agenda_items"."decision_hours" is null or "room_agenda_items"."decision" is not null))
);
--> statement-breakpoint
CREATE TABLE "room_participants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"room_id" uuid NOT NULL,
	"member_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "room_votes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"agenda_item_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"hours" integer NOT NULL,
	CONSTRAINT "room_votes_hours_scale" CHECK ("room_votes"."hours" in (1, 2, 4, 8, 16, 24, 40))
);
--> statement-breakpoint
CREATE TABLE "rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"type" "room_type" NOT NULL,
	"title" text NOT NULL,
	"status" "room_status" DEFAULT 'open' NOT NULL,
	"facilitator_id" uuid NOT NULL,
	"closed_at" timestamp with time zone,
	CONSTRAINT "rooms_title_length" CHECK (char_length("rooms"."title") between 1 and 120),
	CONSTRAINT "rooms_closed_at_matches_status" CHECK (("rooms"."status" = 'closed') = ("rooms"."closed_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "room_agenda_items" ADD CONSTRAINT "room_agenda_items_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_agenda_items" ADD CONSTRAINT "room_agenda_items_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_agenda_items" ADD CONSTRAINT "room_agenda_items_decided_by_id_team_members_id_fk" FOREIGN KEY ("decided_by_id") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_participants" ADD CONSTRAINT "room_participants_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_participants" ADD CONSTRAINT "room_participants_member_id_team_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_votes" ADD CONSTRAINT "room_votes_agenda_item_id_room_agenda_items_id_fk" FOREIGN KEY ("agenda_item_id") REFERENCES "public"."room_agenda_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_votes" ADD CONSTRAINT "room_votes_member_id_team_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_facilitator_id_team_members_id_fk" FOREIGN KEY ("facilitator_id") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "room_agenda_items_task_unique" ON "room_agenda_items" USING btree ("room_id","task_id") WHERE "room_agenda_items"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "room_agenda_items_task_idx" ON "room_agenda_items" USING btree ("task_id");--> statement-breakpoint
CREATE UNIQUE INDEX "room_participants_unique" ON "room_participants" USING btree ("room_id","member_id") WHERE "room_participants"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "room_participants_member_idx" ON "room_participants" USING btree ("member_id");--> statement-breakpoint
CREATE UNIQUE INDEX "room_votes_unique" ON "room_votes" USING btree ("agenda_item_id","member_id") WHERE "room_votes"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "rooms_created_at_idx" ON "rooms" USING btree ("created_at" DESC NULLS LAST);