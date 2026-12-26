CREATE TYPE "public"."retro_column" AS ENUM('went_well', 'went_wrong', 'try_next');--> statement-breakpoint
ALTER TYPE "public"."audit_entity_type" ADD VALUE 'room_retro_card';--> statement-breakpoint
CREATE TABLE "room_retro_cards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"room_id" uuid NOT NULL,
	"author_id" uuid NOT NULL,
	"column" "retro_column" NOT NULL,
	"text" text NOT NULL,
	CONSTRAINT "room_retro_cards_text_length" CHECK (char_length("room_retro_cards"."text") between 1 and 500)
);
--> statement-breakpoint
ALTER TABLE "room_retro_cards" ADD CONSTRAINT "room_retro_cards_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_retro_cards" ADD CONSTRAINT "room_retro_cards_author_id_team_members_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "room_retro_cards_room_idx" ON "room_retro_cards" USING btree ("room_id","created_at");--> statement-breakpoint
CREATE INDEX "room_retro_cards_author_idx" ON "room_retro_cards" USING btree ("author_id");