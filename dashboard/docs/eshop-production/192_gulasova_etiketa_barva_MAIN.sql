-- 192: Gulášová polévka z hlívy ústřičné – opravená etiketa na fotce s beginou (POLÉVKA Z HLÍVY ÚSTŘIČNÉ)
--      a barva polévky na fotce na stole podle hlavní fotky v misce (Lucie 1. 12. 2026)
BEGIN;
DO $$ BEGIN
  IF current_setting('neon.timeline_id', true) IS DISTINCT FROM '70a96b3677653646e65343cae8e27182' THEN
    RAISE EXCEPTION 'Špatná větev';
  END IF;
END $$;
UPDATE product_images SET url = '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-begina-v11.jpg'
WHERE url = '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-begina-v10.jpg';
UPDATE product_images SET url = '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-atmo-v2.jpg'
WHERE url = '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-atmo-v1.jpg';
SELECT url, sort_order FROM product_images
WHERE url LIKE '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-%' ORDER BY sort_order;
COMMIT;
