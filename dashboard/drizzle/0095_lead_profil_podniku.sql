-- Profil podniku u leadu (Jarin 7. 12. 2026: „potřebuju vědět, s kým mluvím“).
-- Míst k sezení, kuchyň, jak to mají teď s polévkou. Nic se nemaže.
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "seats" integer;
--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "kitchen" text;
--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "soup_now" text;
--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "soup_supplier" text;
--> statement-breakpoint
-- Kapacita z formulářů Mety („kapacita: 70“ v záznamu o založení) → míst k sezení.
UPDATE "leads" l SET "seats" = (regexp_match(a."body", 'kapacita: (\d+)'))[1]::int
FROM "lead_activity" a
WHERE a."lead_id" = l."id" AND a."kind" = 'created' AND l."seats" IS NULL
  AND a."body" ~ 'kapacita: \d+' AND (regexp_match(a."body", 'kapacita: (\d+)'))[1]::int BETWEEN 1 AND 5000;
