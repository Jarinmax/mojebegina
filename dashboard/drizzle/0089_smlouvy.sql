-- Smlouvy a dohody (Lucie 5. 12. 2026): evidence smluv v Řízení firmy. Nic se nemaže – ukončené = status 'ended' (Archiv).
CREATE TABLE IF NOT EXISTS "contracts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "folder" text NOT NULL,
  "title" text NOT NULL,
  "party" text,
  "status" text DEFAULT 'signed' NOT NULL,
  "valid_from" date,
  "valid_to" date,
  "payment" text,
  "notice_period" text,
  "note" text,
  "storage_key" text,
  "filename" text,
  "mime_type" text,
  "external_url" text,
  "project_entry_id" uuid,
  "reminded_at" timestamp with time zone,
  "created_by_name" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "contracts_status_check" CHECK ("status" IN ('draft','signed','ended')),
  CONSTRAINT "contracts_folder_check" CHECK ("folder" IN ('najem','spoluprace','brigadnici','dodavatele','fillette','ostatni'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "contracts_project_entry_key" ON "contracts" ("project_entry_id") WHERE "project_entry_id" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "contracts_storage_key_key" ON "contracts" ("storage_key") WHERE "storage_key" IS NOT NULL;
