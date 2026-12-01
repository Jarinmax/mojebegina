-- 194: nové hlavní fotky všech 6 polévek + Ochutnávky polévek 3 × 450 ml v Jarinově stylu (miska shora, krémové pozadí) – Lucie 1. 12. 2026
BEGIN;
DO $$ BEGIN
  IF current_setting('neon.timeline_id', true) IS DISTINCT FROM '70a96b3677653646e65343cae8e27182' THEN
    RAISE EXCEPTION 'Špatná větev';
  END IF;
END $$;
UPDATE product_images SET url = '/eshop/polevky/dynova-polevka-kremova-v1.jpg' WHERE url = '/eshop/polevky/dynova-polevka-miska-v6.jpg';
UPDATE product_images SET url = '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-kremova-v1.jpg' WHERE url = '/eshop/polevky/gulasova-polevka-z-hlivy-ustricne-miska-v10.jpg';
UPDATE product_images SET url = '/eshop/polevky/kulajda-kremova-v1.jpg' WHERE url = '/eshop/polevky/kulajda-miska-v10.jpg';
UPDATE product_images SET url = '/eshop/polevky/rajcatova-polevka-kremova-v1.jpg' WHERE url = '/eshop/polevky/rajcatova-polevka-miska-v6.jpg';
UPDATE product_images SET url = '/eshop/polevky/rajcatova-polevka-s-cervenou-repou-kremova-v1.jpg' WHERE url = '/eshop/polevky/rajcatova-polevka-s-cervenou-repou-miska-v7.jpg';
UPDATE product_images SET url = '/eshop/polevky/spenatova-polevka-kremova-v1.jpg' WHERE url = '/eshop/polevky/spenatova-polevka-miska-v10.jpg';
UPDATE product_images SET url = '/eshop/polevky/ochutnavka-polevek-3x450-v4.jpg' WHERE url = '/eshop/polevky/ochutnavka-polevek-3x450-v3.jpg';
SELECT p.slug, i.url, i.sort_order FROM product_images i JOIN products p ON p.id = i.product_id
WHERE i.url LIKE '/eshop/polevky/%' AND i.sort_order = 0 ORDER BY p.slug;
COMMIT;
