-- Organizér 1.0 (krok 2) — denní mise a schůzky každého člověka ve firmě.
-- Jeden řádek = jeden dokument (např. days/2026-12-02 nebo money/plan) jedné nástěnky (board = userId).
CREATE TABLE IF NOT EXISTS "organizer_docs" (
  "board" text NOT NULL,
  "path" text NOT NULL,
  "data" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "updated_by" text,
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("board", "path")
);
