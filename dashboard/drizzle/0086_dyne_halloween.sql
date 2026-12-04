-- Dýňová polévka: dýně 50 % Hokkaido + 50 % Halloween/muškátová (Jarin + Lucie 4. 12. 2026).
-- Celkem dál 1 175 g dýně na beginu: 587,5 g Hokkaido + 587,5 g Halloween/muškátová.
-- Idempotentní: každý krok jen jednou. Rozpracované várky mají vlastní kopii receptu – nezmění se.
INSERT INTO "recipe_ingredients" ("kind","code","name","price_unit","price_kc","note")
SELECT 'surovina','dyne-halloween','Dýně Halloween / muškátová','kg',12,'Cena prozatím jako Hokkaido – opravit podle první účtenky (4. 12. 2026)'
WHERE NOT EXISTS (SELECT 1 FROM "recipe_ingredients" WHERE "code"='dyne-halloween');
--> statement-breakpoint
UPDATE "recipe_items" SET "sort"="sort"+1
WHERE "recipe_id"='d84d1d71-4aa3-4cd8-9794-a15d387d369e' AND "sort">=2
  AND NOT EXISTS (SELECT 1 FROM "recipe_items" ri JOIN "recipe_ingredients" g ON g."id"=ri."ingredient_id"
                  WHERE ri."recipe_id"='d84d1d71-4aa3-4cd8-9794-a15d387d369e' AND g."code"='dyne-halloween');
--> statement-breakpoint
INSERT INTO "recipe_items" ("recipe_id","ingredient_id","quantity","unit","sort")
SELECT 'd84d1d71-4aa3-4cd8-9794-a15d387d369e', g."id", 587.5, 'g', 2 FROM "recipe_ingredients" g
WHERE g."code"='dyne-halloween'
  AND NOT EXISTS (SELECT 1 FROM "recipe_items" ri WHERE ri."recipe_id"='d84d1d71-4aa3-4cd8-9794-a15d387d369e' AND ri."ingredient_id"=g."id");
--> statement-breakpoint
UPDATE "recipe_items" SET "quantity"=587.5
WHERE "id"='a4d7025e-e59a-4ced-bc4f-62736fccb4d5' AND "quantity"=1175;
--> statement-breakpoint
UPDATE "recipes" SET "procedure_steps" = array_replace("procedure_steps",
  'Přidat brambory, kořen petržele a dýni Hokkaido – vše oloupané a nakrájené na kostky.',
  'Přidat brambory, kořen petržele, dýni Hokkaido a dýni Halloween (nebo muškátovou) – vše oloupané a nakrájené na kostky.')
WHERE "slug"='dynova-polevka';
