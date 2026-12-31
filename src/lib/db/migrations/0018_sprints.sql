ALTER TYPE "public"."audit_entity_type" ADD VALUE 'sprint';--> statement-breakpoint
ALTER TYPE "public"."audit_entity_type" ADD VALUE 'sprint_task';--> statement-breakpoint
CREATE TABLE "sprint_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"sprint_id" uuid NOT NULL,
	"task_id" uuid NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	"added_by_id" uuid NOT NULL,
	"removed_at" timestamp with time zone,
	"removed_by_id" uuid,
	CONSTRAINT "sprint_tasks_removed_complete" CHECK (num_nonnulls("sprint_tasks"."removed_at", "sprint_tasks"."removed_by_id") in (0, 2)),
	CONSTRAINT "sprint_tasks_removed_after_added" CHECK ("sprint_tasks"."removed_at" >= "sprint_tasks"."added_at")
);
--> statement-breakpoint
CREATE TABLE "sprints" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"title" text NOT NULL,
	"goal" text,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"created_by_id" uuid NOT NULL,
	"closed_at" timestamp with time zone,
	"closed_by_id" uuid,
	CONSTRAINT "sprints_title_length" CHECK (char_length("sprints"."title") between 1 and 80),
	CONSTRAINT "sprints_goal_length" CHECK (char_length("sprints"."goal") between 1 and 300),
	CONSTRAINT "sprints_dates_order" CHECK ("sprints"."end_date" >= "sprints"."start_date"),
	CONSTRAINT "sprints_closed_complete" CHECK (num_nonnulls("sprints"."closed_at", "sprints"."closed_by_id") in (0, 2))
);
--> statement-breakpoint
ALTER TABLE "sprint_tasks" ADD CONSTRAINT "sprint_tasks_sprint_id_sprints_id_fk" FOREIGN KEY ("sprint_id") REFERENCES "public"."sprints"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprint_tasks" ADD CONSTRAINT "sprint_tasks_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprint_tasks" ADD CONSTRAINT "sprint_tasks_added_by_id_team_members_id_fk" FOREIGN KEY ("added_by_id") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprint_tasks" ADD CONSTRAINT "sprint_tasks_removed_by_id_team_members_id_fk" FOREIGN KEY ("removed_by_id") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprints" ADD CONSTRAINT "sprints_created_by_id_team_members_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprints" ADD CONSTRAINT "sprints_closed_by_id_team_members_id_fk" FOREIGN KEY ("closed_by_id") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "sprint_tasks_active_unique" ON "sprint_tasks" USING btree ("sprint_id","task_id") WHERE "sprint_tasks"."removed_at" is null and "sprint_tasks"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "sprint_tasks_task_idx" ON "sprint_tasks" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "sprints_start_date_idx" ON "sprints" USING btree ("start_date" DESC NULLS LAST);