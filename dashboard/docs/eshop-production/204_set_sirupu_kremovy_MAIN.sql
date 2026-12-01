-- 204: Ochutnávkový set sirupů – hlavní fotka v krémovém stylu – MAIN
DO $$ BEGIN IF current_setting('neon.timeline_id', true) IS DISTINCT FROM '70a96b3677653646e65343cae8e27182' THEN RAISE EXCEPTION 'Špatná větev'; END IF; END $$;
UPDATE product_images SET url = '/eshop/sirupy/ochutnavkovy-set-sirupu-kremova-v1.jpg' WHERE url = '/eshop/sirupy/ochutnavkovy-set-sirupu-hlavni-v3.jpg';
SELECT url FROM product_images WHERE url LIKE '/eshop/sirupy/ochutnavkovy-set%';
