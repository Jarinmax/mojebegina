-- 180: náhled kategorie Polévky (při sdílení odkazu + dlaždice kategorie) = nová fotka Dýňové v6 (Lucie 27. 11. 2026)
DO $$
BEGIN
  IF current_setting('neon.timeline_id', true) IS DISTINCT FROM '70a96b3677653646e65343cae8e27182' THEN
    RAISE EXCEPTION 'Špatná větev – spouštěj na main.';
  END IF;
  UPDATE product_categories SET image_url = '/eshop/polevky/dynova-polevka-miska-v6.jpg'
  WHERE slug = 'polevky' AND image_url = '/eshop/polevky/dynova-polevka-miska.jpg';
END $$;

SELECT slug, image_url FROM product_categories WHERE slug = 'polevky';
