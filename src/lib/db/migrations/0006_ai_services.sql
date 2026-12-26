CREATE TYPE "public"."ai_service_category" AS ENUM('text', 'analytics', 'research');--> statement-breakpoint
CREATE TYPE "public"."ai_service_key" AS ENUM('discussion_summary', 'release_risks', 'weekly_report_draft', 'feedback_clustering');--> statement-breakpoint
CREATE TYPE "public"."ai_service_status" AS ENUM('enabled', 'disabled');--> statement-breakpoint
ALTER TYPE "public"."audit_action" ADD VALUE 'run';--> statement-breakpoint
ALTER TYPE "public"."audit_entity_type" ADD VALUE 'ai_service';--> statement-breakpoint
CREATE TABLE "ai_services" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"key" "ai_service_key" NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"category" "ai_service_category" NOT NULL,
	"input_description" text NOT NULL,
	"output_description" text NOT NULL,
	"examples" text[] NOT NULL,
	"status" "ai_service_status" DEFAULT 'enabled' NOT NULL,
	"disabled_reason" text,
	CONSTRAINT "ai_services_key_unique" UNIQUE("key"),
	CONSTRAINT "ai_services_disabled_reason_matches_status" CHECK (("ai_services"."status" = 'disabled') = ("ai_services"."disabled_reason" is not null))
);
--> statement-breakpoint
ALTER TABLE "audit_log" DROP CONSTRAINT "audit_log_before_after_match_action";--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_before_after_match_action" CHECK (("audit_log"."action" = 'created' and "audit_log"."before" is null and "audit_log"."after" is not null)
        or ("audit_log"."action" = 'updated' and "audit_log"."before" is not null and "audit_log"."after" is not null)
        or ("audit_log"."action" = 'deleted' and "audit_log"."before" is not null and "audit_log"."after" is null)
        or ("audit_log"."action"::text = 'run' and "audit_log"."before" is null and "audit_log"."after" is not null));