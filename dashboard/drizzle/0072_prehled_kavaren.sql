-- Přehled kaváren: ruční stav firemního zákazníka podle IČO (Jarin + Lucie 28. 11. 2026)
CREATE TABLE IF NOT EXISTS "b2b_customer_status" (
  "ico" text PRIMARY KEY NOT NULL,
  "status" text DEFAULT 'auto' NOT NULL,
  "season_from" smallint,
  "season_to" smallint,
  "note" text,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_by_name" text
);
--> statement-breakpoint
INSERT INTO "b2b_customer_status" ("ico", "status", "season_from", "season_to", "note", "updated_by_name") VALUES
  ('08911088', 'seasonal', 5, 10, 'Food Fest Crew – festivaly, sezónní', 'Jarin a Lucie'),
  ('10691731', 'seasonal', 4, 10, 'Starý chřestýš – jedou od jara do podzimu', 'Jarin a Lucie'),
  ('05481431', 'seasonal', 4, 10, 'Štolmíř – venkovní stánek, přes zimu zavřeno', 'Jarin a Lucie'),
  ('04463633', 'renew', 5, 9, 'Franco (Lhota) – ledové čaje na letní sezónu; obvolá Jarin', 'Jarin a Lucie'),
  ('03674797', 'renew', NULL, NULL, 'Pekařství Martínek – Jarin zkusí obnovit', 'Jarin a Lucie'),
  ('76064506', 'paused', NULL, NULL, 'Poláková si začala polévky dělat sama, asi se jednou vrátí', 'Jarin a Lucie'),
  ('71776664', 'paused', NULL, NULL, 'Kubíková – brali na festival, teď neřešíme', 'Jarin a Lucie'),
  ('09484744', 'ended', NULL, NULL, 'Gastro Mlýny – ukončeno', 'Jarin a Lucie')
ON CONFLICT ("ico") DO NOTHING;
