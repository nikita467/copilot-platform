CREATE TYPE "public"."task_status" AS ENUM('todo', 'in_progress', 'review', 'done');--> statement-breakpoint
CREATE TYPE "public"."team_role" AS ENUM('product_manager', 'developer', 'designer', 'analyst', 'qa');--> statement-breakpoint
CREATE TYPE "public"."app_role" AS ENUM('admin', 'member');--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"title" text NOT NULL,
	"assignee_id" uuid,
	"estimate_hours" numeric(6, 1),
	"status" "task_status" DEFAULT 'todo' NOT NULL,
	"due_date" date,
	"rice_reach" integer,
	"rice_impact" numeric(3, 2),
	"rice_confidence" integer,
	"rice_effort" numeric(6, 1),
	CONSTRAINT "tasks_title_length" CHECK (char_length("tasks"."title") between 1 and 200),
	CONSTRAINT "tasks_estimate_hours_positive" CHECK ("tasks"."estimate_hours" > 0),
	CONSTRAINT "tasks_rice_reach_non_negative" CHECK ("tasks"."rice_reach" >= 0),
	CONSTRAINT "tasks_rice_impact_allowed" CHECK ("tasks"."rice_impact" in (0.25, 0.5, 1, 2, 3)),
	CONSTRAINT "tasks_rice_confidence_percent" CHECK ("tasks"."rice_confidence" between 0 and 100),
	CONSTRAINT "tasks_rice_effort_positive" CHECK ("tasks"."rice_effort" > 0)
);
--> statement-breakpoint
CREATE TABLE "team_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"full_name" text NOT NULL,
	"role" "team_role" NOT NULL,
	"weekly_capacity_hours" integer NOT NULL,
	"user_id" uuid,
	CONSTRAINT "team_members_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "team_members_weekly_capacity_hours_range" CHECK ("team_members"."weekly_capacity_hours" between 0 and 80)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"image" text,
	"email_verified_at" timestamp with time zone,
	"app_role" "app_role" DEFAULT 'member' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assignee_id_team_members_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tasks_assignee_id_idx" ON "tasks" USING btree ("assignee_id");--> statement-breakpoint
CREATE INDEX "tasks_status_idx" ON "tasks" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique" ON "users" USING btree (lower("email"));