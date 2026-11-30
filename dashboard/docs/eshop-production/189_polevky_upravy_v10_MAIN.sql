-- 189: Kulajda se surovinami, Špenátová s méně semínky, Gulášová ve skutečné barvě (hlavní + s beginou), Ochutnávka polévek s černobílými etiketami a novou Kulajdou
BEGIN;
DO $$ BEGIN
  IF current_setting('neon.timeline_id', true) IS DISTINCT FROM '70a96b3677653646e65343cae8e27182' THEN
    RAISE EXCEPTION 'Špatná větev';
  END IF;
END $$;
UPDATE product_images SET url = '/eshop/polevky/kulajda-miska-v10.jpg' WHERE url = '/eshop/polevky/kulajda-miska-v9.jpg';
UPDATE product_images SET url = '/eshop/polevky/spenatova-polevka-miska-v10.jpg' WHERE url = '/eshop/polevky/spenatova-polevka-miska-v7.jpg';
UPDATE product_images SET url = '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-miska-v10.jpg' WHERE url = '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-miska-v6.jpg';
UPDATE product_images SET url = '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-begina-v10.jpg' WHERE url = '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-begina-v7.jpg';
UPDATE product_images SET url = '/eshop/polevky/ochutnavka-polevek-3x450-v3.jpg' WHERE url = '/eshop/polevky/ochutnavka-polevek-3x450-v2.jpg';
COMMIT;
