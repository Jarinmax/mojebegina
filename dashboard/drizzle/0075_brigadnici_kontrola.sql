-- Brigádníci – úprava úkolu a kontrola (Jarin 1. 12. 2026): kontrolní osoba (Jarda Blahout)
-- odškrtnuté úkoly brigádníků svěřených mu na den potvrdí „Zkontroloval jsem“.
ALTER TABLE "helper_tasks" ADD COLUMN IF NOT EXISTS "reviewed_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "helper_tasks" ADD COLUMN IF NOT EXISTS "reviewed_by_name" text;
--> statement-breakpoint
ALTER TABLE "helpers" ADD COLUMN IF NOT EXISTS "supervisor_user_id" text;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "helper_day_supervisors" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "helper_id" uuid NOT NULL REFERENCES "helpers"("id"),
  "day" date NOT NULL,
  "supervisor_user_id" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "helper_day_supervisors_helper_day_unique" UNIQUE ("helper_id", "day")
);
--> statement-breakpoint
-- Úkol „výroba podle receptu“ (Jarin 1. 12. 2026): úkol nese rozpracovanou várku z Receptů.
ALTER TABLE "helper_tasks" ADD COLUMN IF NOT EXISTS "production_run_id" uuid;
