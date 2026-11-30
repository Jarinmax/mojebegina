-- Opuštěné košíky (Lucie 30. 11. 2026): e-mail z rozpracované pokladny, připomínka jednou po 24 h jen stávajícím zákazníkům.
CREATE TABLE IF NOT EXISTS "abandoned_carts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "email" text NOT NULL,
  "name" text,
  "lines" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "reminded_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "abandoned_carts_open_email" ON "abandoned_carts" ("email") WHERE "reminded_at" IS NULL;
