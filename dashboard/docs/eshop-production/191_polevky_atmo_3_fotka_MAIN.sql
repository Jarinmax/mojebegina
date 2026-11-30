-- 191: 3. fotka u všech 6 polévek v atmosférickém stylu úvodní stránky (miska 250 ml, ošatka s chlebem)
BEGIN;
DO $$ BEGIN
  IF current_setting('neon.timeline_id', true) IS DISTINCT FROM '70a96b3677653646e65343cae8e27182' THEN
    RAISE EXCEPTION 'Špatná větev';
  END IF;
END $$;
UPDATE product_images SET
  url = replace(url, '-kavarna-v1.jpg', '-atmo-v1.jpg'),
  alt = replace(alt, 'v kavárně s chlebem a hrnkem horkého nápoje ze sirupu', 's ošatkou chleba a surovinami na dřevěném stole')
WHERE url IN (
  '/eshop/polevky/dynova-polevka-kavarna-v1.jpg',
  '/eshop/polevky/rajcatova-polevka-kavarna-v1.jpg',
  '/eshop/polevky/rajcatova-polevka-s-cervenou-repou-kavarna-v1.jpg',
  '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-kavarna-v1.jpg',
  '/eshop/polevky/kulajda-kavarna-v1.jpg',
  '/eshop/polevky/spenatova-polevka-kavarna-v1.jpg'
);
COMMIT;
