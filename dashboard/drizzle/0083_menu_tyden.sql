-- Týdenní menu bistra (Jarin 2. 12. 2026): kuchařka (Dominika) vyfotí ve své
-- kartě vymyšlené menu na příští týden, appka z fotky udělá návrh po dnech.
-- Kuchařka smí jen přidávat (fotky, jídla), upravovat a mazat smí jen vedení.
CREATE TABLE IF NOT EXISTS "weekly_menus" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "week_start" date NOT NULL,
  "helper_task_id" uuid REFERENCES "helper_tasks"("id"),
  "helper_id" uuid REFERENCES "helpers"("id"),
  "cook_name" text,
  "created_by_name" text,
  "status" text DEFAULT 'navrh' NOT NULL,
  "ai_status" text,
  "ai_error" text,
  "submitted_at" timestamp with time zone,
  "approved_at" timestamp with time zone,
  "approved_by_name" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "weekly_menu_photos" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "menu_id" uuid NOT NULL REFERENCES "weekly_menus"("id") ON DELETE CASCADE,
  "photo_key" text NOT NULL,
  "uploaded_by_name" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "weekly_menu_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "menu_id" uuid NOT NULL REFERENCES "weekly_menus"("id") ON DELETE CASCADE,
  "day" date,
  "course" text NOT NULL,
  "text" text NOT NULL,
  "price_kc" numeric(10, 2),
  "source" text NOT NULL,
  "author_name" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "edited_by_name" text,
  "edited_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "weekly_menu_items_menu_idx" ON "weekly_menu_items" ("menu_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "weekly_menus_task_idx" ON "weekly_menus" ("helper_task_id");
