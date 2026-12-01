-- 193: Dýňová polévka – 3. fotka: nalévání z beginy v kavárně místo atmosférické fotky na stole (Lucie 1. 12. 2026)
BEGIN;
DO $$ BEGIN
  IF current_setting('neon.timeline_id', true) IS DISTINCT FROM '70a96b3677653646e65343cae8e27182' THEN
    RAISE EXCEPTION 'Špatná větev';
  END IF;
END $$;
UPDATE product_images SET
  url = '/eshop/polevky/dynova-polevka-nalevani-v1.jpg',
  alt = 'Dýňová polévka – nalévání z beginy do misky v kavárně'
WHERE url = '/eshop/polevky/dynova-polevka-atmo-v1.jpg';
SELECT url, sort_order FROM product_images
WHERE url LIKE '/eshop/polevky/dynova-polevka-%' ORDER BY sort_order;
COMMIT;
