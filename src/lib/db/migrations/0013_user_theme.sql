CREATE TYPE "public"."ui_theme" AS ENUM('dark', 'light');--> statement-breakpoint
ALTER TYPE "public"."audit_entity_type" ADD VALUE 'user';--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "theme" "ui_theme";