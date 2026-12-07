-- Úřady a dopisy (Lucie 7. 12. 2026): úřední dopisy (sociálka, VoZP, FÚ, insolvence a soud,
-- ostatní) s č. j., VS, lhůtou a poznámkou. Jen Jaroslav a Lucie. Nic se nemaže – vyřízené
-- dostane archived = true.
CREATE TABLE IF NOT EXISTS "official_letters" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "folder" text NOT NULL,
  "title" text NOT NULL,
  "sender" text,
  "delivered_on" date,
  "reference" text,
  "vs" text,
  "deadline_on" date,
  "deadline_note" text,
  "note" text,
  "storage_key" text,
  "filename" text,
  "mime_type" text,
  "archived" boolean NOT NULL DEFAULT false,
  "created_by_name" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "official_letters_storage_key_idx" ON "official_letters" ("storage_key");
