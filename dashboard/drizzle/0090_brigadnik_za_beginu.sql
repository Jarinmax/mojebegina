-- Brigádník placený za hotovou beginu (Lucie + Jarin 5. 12. 2026): Jirka Blahout
-- dostává jen 40 Kč za každou vyrobenou beginu (vč. teplého jídla), žádnou denní sazbu.
ALTER TABLE "helpers" ADD COLUMN IF NOT EXISTS "pay_per_begina_kc" integer;
--> statement-breakpoint
UPDATE "helpers" SET "pay_per_begina_kc" = 40 WHERE "name" = 'Jirka Blahout' AND "pay_per_begina_kc" IS NULL;
