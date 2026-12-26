CREATE TYPE "public"."login_throttle_kind" AS ENUM('ip', 'email_ip', 'email');--> statement-breakpoint
CREATE TABLE "login_throttles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"kind" "login_throttle_kind" NOT NULL,
	"key_hash" text NOT NULL,
	"attempts" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "login_throttles_attempts_not_negative" CHECK ("login_throttles"."attempts" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "login_throttles_key_unique" ON "login_throttles" USING btree ("kind","key_hash");--> statement-breakpoint
CREATE INDEX "login_throttles_expires_at_idx" ON "login_throttles" USING btree ("expires_at");