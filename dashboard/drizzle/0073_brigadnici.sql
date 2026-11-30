-- Brigádníci (Jarin 30. 11. 2026): karta v mobilu přes osobní odkaz – úkoly na den, fotky, výdělek.
CREATE TABLE IF NOT EXISTS "helpers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "token" text NOT NULL,
  "daily_rate_kc" integer DEFAULT 500 NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "helpers_token_unique" UNIQUE ("token")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "helper_tasks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "helper_id" uuid NOT NULL REFERENCES "helpers"("id"),
  "day" date NOT NULL,
  "title" text NOT NULL,
  "photo_required" boolean DEFAULT false NOT NULL,
  "sort" integer DEFAULT 0 NOT NULL,
  "done_at" timestamp with time zone,
  "photo_key" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "helper_tasks_helper_day_idx" ON "helper_tasks" ("helper_id", "day");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "helper_days" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "helper_id" uuid NOT NULL REFERENCES "helpers"("id"),
  "day" date NOT NULL,
  "amount_kc" integer NOT NULL,
  "note" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "helper_days_helper_day_unique" UNIQUE ("helper_id", "day")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "helper_payouts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "helper_id" uuid NOT NULL REFERENCES "helpers"("id"),
  "paid_on" date NOT NULL,
  "amount_kc" integer NOT NULL,
  "kind" text DEFAULT 'zaloha' NOT NULL,
  "for_month" text NOT NULL,
  "note" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "helper_templates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "tasks" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
