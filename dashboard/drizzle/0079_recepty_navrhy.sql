-- Nový recept z kuchyně (Jarin 2. 12. 2026): brigádník při vaření zapisuje
-- suroviny s množstvím, kroky postupu a poznámky k úpravě; vedení vidí celý
-- záznam a může ho opravit. Každé vaření = jedna verze receptu.
CREATE TABLE IF NOT EXISTS "recipe_drafts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "helper_task_id" uuid,
  "helper_id" uuid,
  "made_by" text,
  "created_by_name" text,
  "started_at" timestamp with time zone DEFAULT now() NOT NULL,
  "finished_at" timestamp with time zone,
  "total_weight_g" integer,
  "portions" integer,
  "result_note" text
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "recipe_drafts_name_idx" ON "recipe_drafts" (lower("name"));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "recipe_drafts_task_idx" ON "recipe_drafts" ("helper_task_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "recipe_draft_lines" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "draft_id" uuid NOT NULL REFERENCES "recipe_drafts"("id") ON DELETE CASCADE,
  "kind" text NOT NULL,
  "name" text,
  "amount" numeric(10, 2),
  "unit" text,
  "text" text,
  "author_name" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "edited_by_name" text,
  "edited_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "recipe_draft_lines_draft_idx" ON "recipe_draft_lines" ("draft_id", "created_at");
