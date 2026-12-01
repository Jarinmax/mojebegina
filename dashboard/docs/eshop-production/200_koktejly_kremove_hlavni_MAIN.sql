-- 200: koktejly – krémové hlavní fotky (typická sklenice podle koktejlu) + podávání Kosmopolitan a Granátový Bond – Lucie 1. 12. 2026
BEGIN;
DO $$ BEGIN
  IF current_setting('neon.timeline_id', true) IS DISTINCT FROM '70a96b3677653646e65343cae8e27182' THEN
    RAISE EXCEPTION 'Špatná větev';
  END IF;
END $$;
UPDATE product_images SET url = '/eshop/koktejly/svarak-deluxe-kremova-v2.jpg' WHERE url = '/eshop/koktejly/svarak-deluxe-hlavni.jpg';
UPDATE product_images SET url = '/eshop/koktejly/lady-carneval-kremova-v1.jpg' WHERE url = '/eshop/koktejly/lady-carneval-hlavni-v2.jpg';
UPDATE product_images SET url = '/eshop/koktejly/granatovy-bond-kremova-v1.jpg' WHERE url = '/eshop/koktejly/granatovy-bond-hlavni-v2.jpg';
UPDATE product_images SET url = '/eshop/koktejly/kosmopolitan-kremova-v1.jpg' WHERE url = '/eshop/koktejly/kosmopolitan-hlavni.jpg';
UPDATE products SET description[1] = replace(description[1], 'Stačí nalít do sklenice s ledem.', 'Podávejte dobře vychlazený v koktejlové sklence, nebo nalijte do sklenice s ledem.') WHERE slug = 'kosmopolitan';
UPDATE products SET description[1] = replace(description[1], 'Stačí nalít do sklenice s ledem.', 'Podávejte dobře vychlazený v koktejlové sklence, nebo nalijte do sklenice s ledem.') WHERE slug = 'granatovy-bond';
SELECT p.slug, i.url, p.description[1] FROM product_images i JOIN products p ON p.id = i.product_id
WHERE i.url LIKE '/eshop/koktejly/%kremova%' ORDER BY p.slug;
COMMIT;
