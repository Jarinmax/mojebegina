-- 186: Ochutnávkový set sirupů – fotka s černobílými etiketami na krabici
BEGIN;
DO $$ BEGIN
  IF current_setting('neon.timeline_id', true) IS DISTINCT FROM '70a96b3677653646e65343cae8e27182' THEN
    RAISE EXCEPTION 'Špatná větev';
  END IF;
END $$;
UPDATE product_images SET url = '/eshop/sirupy/ochutnavkovy-set-sirupu-hlavni-v2.jpg' WHERE url = '/eshop/sirupy/ochutnavkovy-set-sirupu-hlavni.jpg';
COMMIT;
