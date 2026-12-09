-- Postup výroby všech polévek (Jarin 3. 12. + 9. 12. 2026, schváleno v Harveym): nahrazuje nesloučený PR #831.
-- Jarin 9. 12.: VŠECHNY suroviny (dýňový olej, kokosové mléko, aroma, vitamin C, kopr) do hrnce PŘED posledním
-- mixováním, aby se rozmixovaly do celé várky; sůl s bramborami; kulajda bez octa a citronu; skořice s kořením;
-- tomatová mletý hřebíček a bazalka 2 kapky na beginu. Stáčení 75 °C, pasterace, zchlazení pod 10 °C do 2 h.
-- Ukáže se v Receptech, u várky i v kartě brigádníka. Rozpracované várky mají vlastní kopii – nezmění se.
UPDATE "recipes" SET "procedure_steps" = ARRAY[
  'Oloupat cibuli a nakrájet ji na kostičky.',
  'Na olivovém oleji osmažit cibuli dozlatova.',
  'Přidat žampiony a restovat, dokud nepustí vodu.',
  'Přidat česnek a mletý kmín, krátce osmahnout.',
  'Přidat oloupané brambory nakrájené na kostky a osolit (mořská sůl).',
  'Zalít čistou filtrovanou vodou a vařit, dokud nejsou brambory úplně měkké.',
  'Přilít kokosové mléko a přidat lahůdkové droždí, krátce povařit.',
  'Přidat čerstvý kopr, dýňový olej a vitamin C (žádný ocet ani citron).',
  'Rozmixovat úplně dohladka, aby prošla kohoutkem.',
  'Ochutnat. Když je potřeba dosolit, přisolit a krátce znovu promixovat.',
  'Polévku horkou stočit do beginy při 75 °C (změřit teploměrem).',
  'Pasterovat: beginu otočit kohoutkem dolů a nechat stát 5 minut.',
  'Šokově zchladit ve studené vodní lázni – do 2 hodin musí mít polévka pod 10 °C (změřit).'
]::text[], "procedure_checks" = ARRAY[
  'cibule zlatá, ne spálená',
  'brambory a tvrdá zelenina úplně měkké',
  'všechny suroviny v hrnci před mixováním',
  'žádné kousky – musí projít kohoutkem',
  'stáčení při 75 °C',
  'pasterace kohoutkem dolů 5 minut',
  'do 2 hodin pod 10 °C'
]::text[] WHERE "slug" = 'kulajda';
--> statement-breakpoint
UPDATE "recipes" SET "procedure_steps" = ARRAY[
  'Oloupat cibuli a nakrájet ji na kostičky.',
  'Na olivovém oleji osmažit cibuli dozlatova.',
  'Přidat oloupané brambory, kořen petržele, dýni Hokkaido a dýni Halloween (nebo muškátovou) nakrájené na kostky a osolit (mořská sůl).',
  'Zalít čistou filtrovanou vodou a vařit, dokud není vše úplně měkké.',
  'Přidat koření: zázvor, muškátový oříšek, hřebíček, chilli, lahůdkové droždí a třtinový cukr.',
  'Přilít kokosové mléko a krátce povařit.',
  'Přidat dýňový olej, esenciální olej koriandr, grepovou šťávu a vitamin C.',
  'Rozmixovat úplně dohladka, aby prošla kohoutkem.',
  'Ochutnat. Když je potřeba dosolit, přisolit a krátce znovu promixovat.',
  'Polévku horkou stočit do beginy při 75 °C (změřit teploměrem).',
  'Pasterovat: beginu otočit kohoutkem dolů a nechat stát 5 minut.',
  'Šokově zchladit ve studené vodní lázni – do 2 hodin musí mít polévka pod 10 °C (změřit).'
]::text[], "procedure_checks" = ARRAY[
  'cibule zlatá, ne spálená',
  'brambory a tvrdá zelenina úplně měkké',
  'všechny suroviny v hrnci před mixováním',
  'žádné kousky – musí projít kohoutkem',
  'stáčení při 75 °C',
  'pasterace kohoutkem dolů 5 minut',
  'do 2 hodin pod 10 °C'
]::text[] WHERE "slug" = 'dynova-polevka';
--> statement-breakpoint
UPDATE "recipes" SET "procedure_steps" = ARRAY[
  'Oloupat cibuli a nakrájet ji na kostičky.',
  'Na olivovém oleji osmažit cibuli dozlatova.',
  'Přidat česnek, krátce osmahnout.',
  'Přidat oloupané brambory nakrájené na kostky a osolit (mořská sůl).',
  'Zalít čistou filtrovanou vodou a vařit, dokud nejsou brambory úplně měkké, pak přidat špenát a krátce povařit.',
  'Přidat koření: kmín mletý a majoránku.',
  'Přilít kokosové mléko a krátce povařit.',
  'Přidat dýňový olej a vitamin C.',
  'Rozmixovat úplně dohladka, aby prošla kohoutkem.',
  'Ochutnat. Když je potřeba dosolit, přisolit a krátce znovu promixovat.',
  'Polévku horkou stočit do beginy při 75 °C (změřit teploměrem).',
  'Pasterovat: beginu otočit kohoutkem dolů a nechat stát 5 minut.',
  'Šokově zchladit ve studené vodní lázni – do 2 hodin musí mít polévka pod 10 °C (změřit).'
]::text[], "procedure_checks" = ARRAY[
  'cibule zlatá, ne spálená',
  'brambory a tvrdá zelenina úplně měkké',
  'všechny suroviny v hrnci před mixováním',
  'žádné kousky – musí projít kohoutkem',
  'stáčení při 75 °C',
  'pasterace kohoutkem dolů 5 minut',
  'do 2 hodin pod 10 °C'
]::text[] WHERE "slug" = 'spenatova-polevka';
--> statement-breakpoint
UPDATE "recipes" SET "procedure_steps" = ARRAY[
  'Oloupat cibuli a nakrájet ji na kostičky.',
  'Na olivovém oleji osmažit cibuli dozlatova.',
  'Přidat oloupané brambory, kořen petržele a červenou řepu nakrájené na kostky a osolit (mořská sůl).',
  'Přidat pasírovaná rajčata a rajčatový protlak, zalít čistou filtrovanou vodou a vařit, dokud není vše úplně měkké.',
  'Přidat třtinový cukr.',
  'Přilít kokosové mléko a krátce povařit.',
  'Přidat esenciální olej bazalka (2 kapky na beginu) a vitamin C.',
  'Rozmixovat úplně dohladka, aby prošla kohoutkem.',
  'Ochutnat. Když je potřeba dosolit, přisolit a krátce znovu promixovat.',
  'Polévku horkou stočit do beginy při 75 °C (změřit teploměrem).',
  'Pasterovat: beginu otočit kohoutkem dolů a nechat stát 5 minut.',
  'Šokově zchladit ve studené vodní lázni – do 2 hodin musí mít polévka pod 10 °C (změřit).'
]::text[], "procedure_checks" = ARRAY[
  'cibule zlatá, ne spálená',
  'brambory a tvrdá zelenina úplně měkké',
  'všechny suroviny v hrnci před mixováním',
  'žádné kousky – musí projít kohoutkem',
  'stáčení při 75 °C',
  'pasterace kohoutkem dolů 5 minut',
  'do 2 hodin pod 10 °C'
]::text[] WHERE "slug" = 'rajcatova-polevka-s-repou';
--> statement-breakpoint
UPDATE "recipes" SET "procedure_steps" = ARRAY[
  'Oloupat cibuli a nakrájet ji na kostičky.',
  'Na olivovém oleji osmažit cibuli dozlatova.',
  'Přidat česnek, krátce osmahnout.',
  'Přidat oloupané brambory a kořen petržele nakrájené na kostky a osolit (mořská sůl).',
  'Přidat pasírovaná rajčata a rajčatový protlak, zalít čistou filtrovanou vodou a vařit, dokud není vše úplně měkké.',
  'Přidat koření: libeček, kardamom, mletý hřebíček, černý pepř a třtinový cukr.',
  'Přilít kokosové mléko a krátce povařit.',
  'Přidat esenciální olej bazalka (2 kapky na beginu) a vitamin C.',
  'Rozmixovat úplně dohladka, aby prošla kohoutkem.',
  'Ochutnat. Když je potřeba dosolit, přisolit a krátce znovu promixovat.',
  'Polévku horkou stočit do beginy při 75 °C (změřit teploměrem).',
  'Pasterovat: beginu otočit kohoutkem dolů a nechat stát 5 minut.',
  'Šokově zchladit ve studené vodní lázni – do 2 hodin musí mít polévka pod 10 °C (změřit).'
]::text[], "procedure_checks" = ARRAY[
  'cibule zlatá, ne spálená',
  'brambory a tvrdá zelenina úplně měkké',
  'všechny suroviny v hrnci před mixováním',
  'žádné kousky – musí projít kohoutkem',
  'stáčení při 75 °C',
  'pasterace kohoutkem dolů 5 minut',
  'do 2 hodin pod 10 °C'
]::text[] WHERE "slug" = 'tomatova-polevka';
--> statement-breakpoint
UPDATE "recipes" SET "procedure_steps" = ARRAY[
  'Oloupat cibuli a nakrájet ji na kostičky.',
  'Na olivovém oleji osmažit cibuli dozlatova.',
  'Přidat hlívu ústřičnou a restovat, dokud nepustí vodu.',
  'Přidat česnek, kmín, majoránku, skořici, chilli a černý pepř, krátce osmahnout.',
  'Přidat sladkou a uzenou papriku a hned rajčatový protlak (paprika se nesmí připálit).',
  'Přidat oloupané brambory nakrájené na kostky a osolit (mořská sůl).',
  'Zalít čistou filtrovanou vodou a vařit, dokud nejsou brambory úplně měkké.',
  'Přidat lahůdkové droždí, dýňový olej a vitamin C.',
  'Rozmixovat úplně dohladka, aby prošla kohoutkem.',
  'Ochutnat. Když je potřeba dosolit, přisolit a krátce znovu promixovat.',
  'Polévku horkou stočit do beginy při 75 °C (změřit teploměrem).',
  'Pasterovat: beginu otočit kohoutkem dolů a nechat stát 5 minut.',
  'Šokově zchladit ve studené vodní lázni – do 2 hodin musí mít polévka pod 10 °C (změřit).'
]::text[], "procedure_checks" = ARRAY[
  'cibule zlatá, ne spálená',
  'brambory a tvrdá zelenina úplně měkké',
  'všechny suroviny v hrnci před mixováním',
  'žádné kousky – musí projít kohoutkem',
  'stáčení při 75 °C',
  'pasterace kohoutkem dolů 5 minut',
  'do 2 hodin pod 10 °C'
]::text[] WHERE "slug" = 'gulasova-polevka-z-hlivy';
