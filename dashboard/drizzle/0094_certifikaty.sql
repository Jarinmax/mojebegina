-- Certifikáty a specifikace surovin (Lucie 6. 12. 2026: „ve výrobě dej certifikáty a specifikace“).
-- Dokumenty od dodavatelů (COA, TDS, FT) seskupené podle druhu suroviny a suroviny. Nic se nemaže –
-- starší verze dostane archived = true.
CREATE TABLE IF NOT EXISTS "ingredient_certificates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "category" text NOT NULL,
  "item" text NOT NULL,
  "supplier" text,
  "title" text NOT NULL,
  "batch" text,
  "best_before" date,
  "note" text,
  "storage_key" text NOT NULL,
  "filename" text NOT NULL,
  "mime_type" text NOT NULL,
  "archived" boolean NOT NULL DEFAULT false,
  "created_by_name" text,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ingredient_certificates_storage_key_idx" ON "ingredient_certificates" ("storage_key");
