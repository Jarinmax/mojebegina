-- 196: 3. fotka nalévání z beginy u Tomatové, Gulášové, Rajčatové s řepou a Špenátové + světlejší Tomatová a Rajčatová s řepou (Lucie 1. 12. 2026)
BEGIN;
DO $$ BEGIN
  IF current_setting('neon.timeline_id', true) IS DISTINCT FROM '70a96b3677653646e65343cae8e27182' THEN
    RAISE EXCEPTION 'Špatná větev';
  END IF;
END $$;
UPDATE product_images SET url = '/eshop/polevky/rajcatova-polevka-kremova-v2.jpg' WHERE url = '/eshop/polevky/rajcatova-polevka-kremova-v1.jpg';
UPDATE product_images SET url = '/eshop/polevky/rajcatova-polevka-s-cervenou-repou-kremova-v2.jpg' WHERE url = '/eshop/polevky/rajcatova-polevka-s-cervenou-repou-kremova-v1.jpg';
UPDATE product_images SET url = '/eshop/polevky/rajcatova-polevka-nalevani-v1.jpg', alt = 'Tomatová polévka – nalévání z beginy do misky v kavárně' WHERE url = '/eshop/polevky/rajcatova-polevka-atmo-v1.jpg';
UPDATE product_images SET url = '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-nalevani-v1.jpg', alt = 'Gulášová polévka z hlívy ústřičné – nalévání z beginy do misky v kavárně' WHERE url = '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-atmo-v2.jpg';
UPDATE product_images SET url = '/eshop/polevky/rajcatova-polevka-s-cervenou-repou-nalevani-v1.jpg', alt = 'Rajčatová polévka s červenou řepou – nalévání z beginy do misky v kavárně' WHERE url = '/eshop/polevky/rajcatova-polevka-s-cervenou-repou-atmo-v1.jpg';
UPDATE product_images SET url = '/eshop/polevky/spenatova-polevka-nalevani-v1.jpg', alt = 'Špenátová polévka – nalévání z beginy do misky v kavárně' WHERE url = '/eshop/polevky/spenatova-polevka-atmo-v1.jpg';
SELECT p.slug, i.url, i.sort_order FROM product_images i JOIN products p ON p.id = i.product_id
WHERE i.url LIKE '/eshop/polevky/%' ORDER BY p.slug, i.sort_order;
COMMIT;
