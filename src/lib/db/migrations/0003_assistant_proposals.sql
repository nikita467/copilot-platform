CREATE TYPE "public"."proposal_action" AS ENUM('reassign_task');--> statement-breakpoint
CREATE TYPE "public"."proposal_stale_reason" AS ENUM('task_deleted', 'assignee_changed', 'task_started', 'assignee_unavailable', 'overload_resolved', 'would_overload', 'superseded');--> statement-breakpoint
CREATE TYPE "public"."proposal_status" AS ENUM('pending', 'confirmed', 'rejected', 'stale');--> statement-breakpoint
ALTER TYPE "public"."audit_entity_type" ADD VALUE 'assistant_proposal';--> statement-breakpoint
CREATE TABLE "assistant_proposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"action_type" "proposal_action" NOT NULL,
	"task_id" uuid NOT NULL,
	"payload" jsonb NOT NULL,
	"title" text NOT NULL,
	"reason" text NOT NULL,
	"status" "proposal_status" DEFAULT 'pending' NOT NULL,
	"stale_reason" "proposal_stale_reason",
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	CONSTRAINT "assistant_proposals_decision_matches_status" CHECK (("assistant_proposals"."status" = 'pending' and "assistant_proposals"."decided_by" is null and "assistant_proposals"."decided_at" is null)
        or ("assistant_proposals"."status" <> 'pending' and "assistant_proposals"."decided_by" is not null and "assistant_proposals"."decided_at" is not null)),
	CONSTRAINT "assistant_proposals_stale_reason_matches_status" CHECK (("assistant_proposals"."status" = 'stale') = ("assistant_proposals"."stale_reason" is not null))
);
--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "proposal_id" uuid;--> statement-breakpoint
ALTER TABLE "assistant_proposals" ADD CONSTRAINT "assistant_proposals_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assistant_proposals" ADD CONSTRAINT "assistant_proposals_decided_by_team_members_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assistant_proposals_task_id_idx" ON "assistant_proposals" USING btree ("task_id");--> statement-breakpoint
CREATE UNIQUE INDEX "assistant_proposals_one_pending_idx" ON "assistant_proposals" USING btree ("task_id","action_type") WHERE "assistant_proposals"."status" = 'pending' and "assistant_proposals"."deleted_at" is null;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_proposal_id_assistant_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."assistant_proposals"("id") ON DELETE no action ON UPDATE no action;