-- Zápisník bistra (Jarin 2. 12. 2026): myšlenky, důležité údaje, úkoly,
-- hlasové poznámky, fotky a dokumenty k Zahradnímu Bistru Begina.
-- Nic se nemaže natrvalo — poznámka jde do archivu.
CREATE TABLE IF NOT EXISTS "bistro_notes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "kind" text NOT NULL,
  "title" text,
  "body" text,
  "pinned" boolean DEFAULT false NOT NULL,
  "done_at" timestamp with time zone,
  "author_name" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone,
  "updated_by_name" text,
  "archived_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "bistro_note_files" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "note_id" uuid NOT NULL REFERENCES "bistro_notes"("id") ON DELETE CASCADE,
  "storage_key" text NOT NULL,
  "filename" text NOT NULL,
  "mime_type" text NOT NULL,
  "bytes" integer NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "bistro_note_files_note_idx" ON "bistro_note_files" ("note_id");
