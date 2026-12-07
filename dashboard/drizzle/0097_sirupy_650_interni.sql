-- Sirupy 650 ml jen pro Lucii (Lucie 7. 12. 2026): doprodej starších stříbrných
-- sáčků 650 ml. Balení s internal_only = true vidí a objedná jen prohlížeč
-- s cookie z tajného odkazu (lib/eshop/internalAccess.ts). Nic se nemaže.
ALTER TABLE "product_variants" ADD COLUMN IF NOT EXISTS "internal_only" boolean NOT NULL DEFAULT false;
--> statement-breakpoint
-- stávající 650 ml (Lipový, Meduňkový, Zázvorový) – zůstávají aktivní, jen skryté zákazníkům
UPDATE "product_variants" SET "internal_only" = true, "updated_at" = now()
WHERE "sku" IN ('lipovy-sirup-750ml', 'medunkovy-sirup-s-levanduli-750ml', 'zazvorovy-sirup-750ml');
--> statement-breakpoint
-- nové 650 ml pro Šaman, Heřmánkový, Ibiškový, Šípkový (199 Kč jako ostatní 650 ml)
INSERT INTO "product_variants" ("product_id", "sku", "label", "short_note", "package_description", "volume_ml", "servings", "price_b2c_kc", "weight_g", "is_active", "sold_out", "sort_order", "internal_only")
SELECT p."id", p."slug" || '-650ml', '650 ml', 'Až 32 nápojů',
       '650 ml – lehké balení ve stříbrném sáčku se šroubovacím uzávěrem, vhodné pro menší spotřebu.',
       650, 32, 199, 750, true, false, 30, true
FROM "products" p
WHERE p."slug" IN ('bylinny-sirup-saman', 'hermankovy-sirup', 'ibiskovy-sirup', 'sipkovy-sirup')
ON CONFLICT ("sku") DO NOTHING;
