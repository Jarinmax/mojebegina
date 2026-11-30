-- 188: Polévky – zpět původní hlavní fotky (nové se nelíbí), Kulajda zůstává nová (v9)
BEGIN;
DO $$ BEGIN
  IF current_setting('neon.timeline_id', true) IS DISTINCT FROM '70a96b3677653646e65343cae8e27182' THEN
    RAISE EXCEPTION 'Špatná větev';
  END IF;
END $$;
UPDATE product_images SET url = '/eshop/polevky/dynova-polevka-miska-v6.jpg' WHERE url = '/eshop/polevky/dynova-polevka-miska-v9.jpg';
UPDATE product_images SET url = '/eshop/polevky/rajcatova-polevka-miska-v6.jpg' WHERE url = '/eshop/polevky/rajcatova-polevka-miska-v9.jpg';
UPDATE product_images SET url = '/eshop/polevky/rajcatova-polevka-s-cervenou-repou-miska-v7.jpg' WHERE url = '/eshop/polevky/rajcatova-polevka-s-cervenou-repou-miska-v9.jpg';
UPDATE product_images SET url = '/eshop/polevky/spenatova-polevka-miska-v7.jpg' WHERE url = '/eshop/polevky/spenatova-polevka-miska-v9.jpg';
UPDATE product_images SET url = '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-miska-v6.jpg' WHERE url = '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-miska-v9.jpg';
COMMIT;
