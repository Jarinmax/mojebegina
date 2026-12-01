-- 199: nové hlavní fotky 7 sirupů v krémovém stylu (limonáda + horký nápoj v hrnku) – Lucie 1. 12. 2026
BEGIN;
DO $$ BEGIN
  IF current_setting('neon.timeline_id', true) IS DISTINCT FROM '70a96b3677653646e65343cae8e27182' THEN
    RAISE EXCEPTION 'Špatná větev';
  END IF;
END $$;
UPDATE product_images SET url = '/eshop/sirupy/lipovy-sirup-kremova-v1.jpg' WHERE url = '/eshop/sirupy/lipovy-sirup-hlavni.jpg';
UPDATE product_images SET url = '/eshop/sirupy/zazvorovy-sirup-kremova-v1.jpg' WHERE url = '/eshop/sirupy/zazvorovy-sirup-hlavni.jpg';
UPDATE product_images SET url = '/eshop/sirupy/hermankovy-sirup-kremova-v1.jpg' WHERE url = '/eshop/sirupy/hermankovy-sirup-hlavni.jpg';
UPDATE product_images SET url = '/eshop/sirupy/ibiskovy-sirup-kremova-v1.jpg' WHERE url = '/eshop/sirupy/ibiskovy-sirup-hlavni.jpg';
UPDATE product_images SET url = '/eshop/sirupy/sipkovy-sirup-kremova-v1.jpg' WHERE url = '/eshop/sirupy/sipkovy-sirup-hlavni.jpg';
UPDATE product_images SET url = '/eshop/sirupy/medunkovy-sirup-s-levanduli-kremova-v1.jpg' WHERE url = '/eshop/sirupy/medunkovy-sirup-s-levanduli-hlavni.jpg';
UPDATE product_images SET url = '/eshop/sirupy/bylinny-sirup-saman-kremova-v1.jpg' WHERE url = '/eshop/sirupy/bylinny-sirup-saman-hlavni.jpg';
SELECT p.slug, i.url, i.sort_order FROM product_images i JOIN products p ON p.id = i.product_id
WHERE i.url LIKE '/eshop/sirupy/%kremova%' ORDER BY p.slug;
COMMIT;
