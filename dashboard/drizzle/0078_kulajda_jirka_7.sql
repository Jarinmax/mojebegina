-- Jarin 2. 12. 2026: várka Kulajdy v kartě Jirky Blahouta má být 7 begin (text úkolu
-- byl opraven na 7, várka zůstala na 6 a byla omylem zrušená). Jen tahle jedna várka,
-- jen dokud není dokončená a má pořád 6 — opakovaný build už nic nezmění.
UPDATE "production_runs" SET "batch_count" = 7, "cancelled_at" = NULL, "updated_at" = now()
 WHERE "id" = '6f210227-76aa-4c75-9303-19973c03d54d' AND "finished_at" IS NULL AND "batch_count" = 6;
