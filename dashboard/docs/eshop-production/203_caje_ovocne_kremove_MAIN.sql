-- 203: čaje (beginy 3 l) + ovocné nápoje (hlavní + beginy) v krémovém stylu – MAIN
DO $$ BEGIN IF current_setting('neon.timeline_id', true) IS DISTINCT FROM '70a96b3677653646e65343cae8e27182' THEN RAISE EXCEPTION 'Špatná větev'; END IF; END $$;
UPDATE product_images SET url = '/eshop/caje/bylinny-caj-saman-begina-kremova-v1.jpg' WHERE url = '/eshop/caje/bylinny-caj-saman-begina-v2-etiketa2.jpg';
UPDATE product_images SET url = '/eshop/caje/cerny-caj-golden-nepal-begina-kremova-v1.jpg' WHERE url = '/eshop/caje/cerny-caj-golden-nepal-begina-v2-etiketa2.jpg';
UPDATE product_images SET url = '/eshop/caje/hermankovy-caj-begina-kremova-v1.jpg' WHERE url = '/eshop/caje/hermankovy-caj-begina-v2-etiketa2.jpg';
UPDATE product_images SET url = '/eshop/caje/ibiskovy-caj-begina-kremova-v1.jpg' WHERE url = '/eshop/caje/ibiskovy-caj-begina-v2-etiketa2.jpg';
UPDATE product_images SET url = '/eshop/caje/jasminovy-zeleny-caj-begina-kremova-v1.jpg' WHERE url = '/eshop/caje/jasminovy-zeleny-caj-begina-v2-etiketa2.jpg';
UPDATE product_images SET url = '/eshop/caje/lipovy-caj-begina-kremova-v1.jpg' WHERE url = '/eshop/caje/lipovy-caj-begina-v2-etiketa2.jpg';
UPDATE product_images SET url = '/eshop/caje/medunkovy-caj-s-levanduli-begina-kremova-v1.jpg' WHERE url = '/eshop/caje/medunkovy-caj-s-levanduli-begina-v2-etiketa2.jpg';
UPDATE product_images SET url = '/eshop/caje/zazvorovy-caj-begina-kremova-v1.jpg' WHERE url = '/eshop/caje/zazvorovy-caj-begina-v2-etiketa2.jpg';
UPDATE product_images SET url = '/eshop/ovocne-napoje/cervankove-nebe-begina-kremova-v1.jpg' WHERE url = '/eshop/ovocne-napoje/cervankove-nebe-begina-v4-etiketa2.jpg';
UPDATE product_images SET url = '/eshop/ovocne-napoje/dum-u-jezera-begina-kremova-v1.jpg' WHERE url = '/eshop/ovocne-napoje/dum-u-jezera-begina-v4-etiketa2.jpg';
UPDATE product_images SET url = '/eshop/ovocne-napoje/malinovy-svarak-nealko-begina-kremova-v1.jpg' WHERE url = '/eshop/ovocne-napoje/malinovy-svarak-nealko-begina-v4-etiketa2.jpg';
UPDATE product_images SET url = '/eshop/ovocne-napoje/cervankove-nebe-kremova-v1.jpg' WHERE url = '/eshop/ovocne-napoje/cervankove-nebe-hlavni-v3.jpg';
UPDATE product_images SET url = '/eshop/ovocne-napoje/dum-u-jezera-kremova-v1.jpg' WHERE url = '/eshop/ovocne-napoje/dum-u-jezera-hlavni-v3.jpg';
UPDATE product_images SET url = '/eshop/ovocne-napoje/malinovy-svarak-nealko-kremova-v1.jpg' WHERE url = '/eshop/ovocne-napoje/malinovy-svarak-nealko-hlavni-v2.jpg';
SELECT count(*) AS hotovo FROM product_images WHERE url LIKE '/eshop/caje/%begina-kremova-v1.jpg' OR url LIKE '/eshop/ovocne-napoje/%kremova-v1.jpg';
