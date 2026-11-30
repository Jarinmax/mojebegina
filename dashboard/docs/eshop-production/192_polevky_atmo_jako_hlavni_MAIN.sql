-- 192: atmosférické fotky polévek jako HLAVNÍ (1. fotka), bílé pohledy shora až jako 3. fotka (Lucie 30. 11. 2026)
BEGIN;
DO $$ BEGIN
  IF current_setting('neon.timeline_id', true) IS DISTINCT FROM '70a96b3677653646e65343cae8e27182' THEN
    RAISE EXCEPTION 'Špatná větev';
  END IF;
END $$;
UPDATE product_images SET sort_order = 99 WHERE url LIKE '/eshop/polevky/%-miska-v%.jpg' AND sort_order = 0
  AND product_id IN (SELECT id FROM products WHERE slug IN ('dynova-polevka','kulajda','gulasova-polevka-z-hlivy-ustricne','rajcatova-polevka','spenatova-polevka','rajcatova-polevka-s-cervenou-repou'));
UPDATE product_images SET sort_order = 0 WHERE url LIKE '/eshop/polevky/%-atmo-v1.jpg' AND sort_order = 2
  AND product_id IN (SELECT id FROM products WHERE slug IN ('dynova-polevka','kulajda','gulasova-polevka-z-hlivy-ustricne','rajcatova-polevka','spenatova-polevka','rajcatova-polevka-s-cervenou-repou'));
UPDATE product_images SET sort_order = 2 WHERE sort_order = 99 AND url LIKE '/eshop/polevky/%-miska-v%.jpg';
SELECT p.slug, i.sort_order, i.url FROM product_images i JOIN products p ON p.id = i.product_id
WHERE p.slug IN ('dynova-polevka','kulajda','gulasova-polevka-z-hlivy-ustricne','rajcatova-polevka','spenatova-polevka','rajcatova-polevka-s-cervenou-repou')
ORDER BY 1, 2;
COMMIT;
