-- Написано вручную вместо сгенерированного «удалить тип и создать заново»: так прежние admin
-- становятся owner, а не ломают миграцию. Схема в итоге та же, что в snapshot (ADR 0012).
ALTER TYPE "public"."app_role" RENAME VALUE 'admin' TO 'owner';--> statement-breakpoint
ALTER TYPE "public"."app_role" ADD VALUE 'viewer';--> statement-breakpoint
-- Роль выбирают явно: по умолчанию никаких прав не выдаём.
ALTER TABLE "users" ALTER COLUMN "app_role" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "password_hash" text;
