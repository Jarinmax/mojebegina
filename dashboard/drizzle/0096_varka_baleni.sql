-- Balení ve výrobě (Lucie 7. 12. 2026): u sirupu zadat „5 begin, 2 ochutnávkové
-- kapsičky 108 ml, 4 sáčky 500 ml“, ať brigádník ví, co do čeho plnit.
-- packaging = [{ "volumeMl": 3000, "count": 5 }, …], total_ml = celkem k uvaření.
-- Starší várky mají NULL (= jen beginy podle batch_count). Nic se nemaže.
ALTER TABLE "production_runs" ADD COLUMN IF NOT EXISTS "packaging" jsonb;
--> statement-breakpoint
ALTER TABLE "production_runs" ADD COLUMN IF NOT EXISTS "total_ml" integer;
