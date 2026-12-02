-- Osobní složka v kartě brigádníka (Jarin 2. 12. 2026): brigádník si zapisuje
-- vlastní úkoly ze soukromého života, aby na ně nemusel myslet v práci.
-- Vidí je jen on přes svůj osobní odkaz — vedení je nikde nezobrazuje
-- a do výplaty ani bodů se nepočítají.
CREATE TABLE IF NOT EXISTS "helper_personal_tasks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "helper_id" uuid NOT NULL REFERENCES "helpers"("id"),
  "title" text NOT NULL,
  "done_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "helper_personal_tasks_helper_idx" ON "helper_personal_tasks" ("helper_id");
