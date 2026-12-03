-- Soubory k úkolu brigádníka (Jarin 3. 12. 2026): brigádník nahraje do úkolu
-- videa / fotky v plném rozlišení (např. natočená videa se svařákem pro Lucii).
-- Velké soubory se nahrávají po částech (parts) přímo do privátního Blobu.
CREATE TABLE IF NOT EXISTS "helper_task_files" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "task_id" uuid NOT NULL REFERENCES "helper_tasks"("id"),
  "helper_id" uuid NOT NULL REFERENCES "helpers"("id"),
  "file_key" text NOT NULL,
  "parts" integer NOT NULL,
  "filename" text NOT NULL,
  "mime_type" text NOT NULL,
  "bytes" bigint NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "helper_task_files_task_idx" ON "helper_task_files" ("task_id");
