-- 202: čaje – hlavní fotky v krémovém stylu – MAIN
DO $$ BEGIN IF current_setting('neon.timeline_id', true) IS DISTINCT FROM '70a96b3677653646e65343cae8e27182' THEN RAISE EXCEPTION 'Špatná větev'; END IF; END $$;
UPDATE product_images SET url = '/eshop/caje/bylinny-caj-saman-kremova-v1.jpg' WHERE url = '/eshop/bylinny-caj-saman.jpg';
UPDATE product_images SET url = '/eshop/caje/cerny-caj-golden-nepal-kremova-v1.jpg' WHERE url = '/eshop/cerny-caj-golden-nepal.jpg';
UPDATE product_images SET url = '/eshop/caje/hermankovy-caj-kremova-v1.jpg' WHERE url = '/eshop/hermankovy-caj.jpg';
UPDATE product_images SET url = '/eshop/caje/ibiskovy-caj-kremova-v1.jpg' WHERE url = '/eshop/ibiskovy-caj.jpg';
UPDATE product_images SET url = '/eshop/caje/jasminovy-zeleny-caj-kremova-v1.jpg' WHERE url = '/eshop/jasminovy-zeleny-caj.jpg';
UPDATE product_images SET url = '/eshop/caje/lipovy-caj-kremova-v1.jpg' WHERE url = '/eshop/lipovy-caj.jpg';
UPDATE product_images SET url = '/eshop/caje/medunkovy-caj-s-levanduli-kremova-v1.jpg' WHERE url = '/eshop/medunkovy-caj-s-levanduli.jpg';
UPDATE product_images SET url = '/eshop/caje/zazvorovy-caj-kremova-v1.jpg' WHERE url = '/eshop/zazvorovy-caj.jpg';
SELECT p.slug, pi.url FROM product_images pi JOIN products p ON p.id = pi.product_id WHERE pi.url LIKE '/eshop/caje/%-kremova-v1.jpg' ORDER BY p.slug;
