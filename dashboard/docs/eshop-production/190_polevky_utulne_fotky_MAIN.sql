-- 190: Útulná fotka v kavárně jako 3. fotka u všech 6 polévek (hrnek horkého nápoje ze sirupu, žádné kafe)
BEGIN;
DO $$ BEGIN
  IF current_setting('neon.timeline_id', true) IS DISTINCT FROM '70a96b3677653646e65343cae8e27182' THEN
    RAISE EXCEPTION 'Špatná větev';
  END IF;
END $$;
INSERT INTO product_images (product_id, url, alt, sort_order)
SELECT p.id, v.url, v.alt, 2
FROM (VALUES
  ('Dýňová polévka', '/eshop/polevky/dynova-polevka-kavarna-v1.jpg', 'Dýňová polévka v kavárně s chlebem a hrnkem horkého nápoje ze sirupu'),
  ('Tomatová polévka', '/eshop/polevky/rajcatova-polevka-kavarna-v1.jpg', 'Tomatová polévka v kavárně s chlebem a hrnkem horkého nápoje ze sirupu'),
  ('Rajčatová polévka s červenou řepou', '/eshop/polevky/rajcatova-polevka-s-cervenou-repou-kavarna-v1.jpg', 'Rajčatová polévka s červenou řepou v kavárně s chlebem a hrnkem horkého nápoje ze sirupu'),
  ('Gulášová polévka z hlívy ústřičné', '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-kavarna-v1.jpg', 'Gulášová polévka z hlívy ústřičné v kavárně s chlebem a hrnkem horkého nápoje ze sirupu'),
  ('Kulajda', '/eshop/polevky/kulajda-kavarna-v1.jpg', 'Kulajda v kavárně s chlebem a hrnkem horkého nápoje ze sirupu'),
  ('Špenátová polévka', '/eshop/polevky/spenatova-polevka-kavarna-v1.jpg', 'Špenátová polévka v kavárně s chlebem a hrnkem horkého nápoje ze sirupu')
) AS v(name, url, alt)
JOIN products p ON p.name = v.name
WHERE NOT EXISTS (SELECT 1 FROM product_images pi WHERE pi.url = v.url);
COMMIT;
