-- Jednotný postup výroby všech polévek (Jarin 3. 12. 2026, schváleno v chatu): cibule na olivovém oleji,
-- houby, tvrdá zelenina, voda + sůl, doměkka, koření, dýňový olej, mixování, kokosové mléko,
-- esenciální olej, bylinky + vitamin C; stáčení 75 °C, pasterace kohoutkem dolů, zchlazení pod 10 °C do 2 h.
UPDATE "recipes" SET "procedure_steps" = ARRAY[
  'Oloupat cibuli a nakrájet ji na kostičky.',
  'Na olivovém oleji osmažit cibuli dozlatova.',
  'Přidat žampiony a restovat, dokud nepustí vodu.',
  'Přidat oloupané brambory a česnek nakrájené na kostky.',
  'Zalít čistou filtrovanou vodou, přivést k varu a osolit (mořská sůl).',
  'Vařit, dokud nejsou brambory úplně měkké.',
  'Přidat koření: kmín mletý a lahůdkové droždí. Nechat chvíli odstát.',
  'Přidat dýňový olej.',
  'Rozmixovat úplně dohladka, aby prošla kohoutkem.',
  'Přidat kokosové mléko.',
  'Úplně nakonec přidat čerstvý kopr a vitamin C.',
  'Polévku horkou stočit do beginy při 75 °C (změřit teploměrem).',
  'Pasterovat: beginu otočit kohoutkem dolů a nechat stát 5 minut.',
  'Šokově zchladit ve studené vodní lázni – do 2 hodin musí mít polévka pod 10 °C (změřit).'
]::text[], "procedure_checks" = ARRAY[
  'cibule zlatá, ne spálená',
  'brambory a tvrdá zelenina úplně měkké',
  'žádné kousky – musí projít kohoutkem',
  'stáčení při 75 °C',
  'pasterace kohoutkem dolů 5 minut',
  'do 2 hodin pod 10 °C'
]::text[] WHERE "slug" = 'kulajda';
--> statement-breakpoint
UPDATE "recipes" SET "procedure_steps" = ARRAY[
  'Oloupat cibuli a nakrájet ji na kostičky.',
  'Na olivovém oleji osmažit cibuli dozlatova.',
  'Přidat oloupané brambory, kořen petržele a dýni Hokkaido nakrájené na kostky.',
  'Zalít čistou filtrovanou vodou, přivést k varu a osolit (mořská sůl).',
  'Vařit, dokud nejsou brambory, petržel a dýně úplně měkké.',
  'Přidat koření: zázvor, muškátový oříšek, hřebíček, chilli, lahůdkové droždí a třtinový cukr. Nechat chvíli odstát.',
  'Přidat dýňový olej.',
  'Rozmixovat úplně dohladka, aby prošla kohoutkem.',
  'Přidat kokosové mléko.',
  'Přidat esenciální olej koriandr.',
  'Úplně nakonec přidat grepovou šťávu a vitamin C.',
  'Polévku horkou stočit do beginy při 75 °C (změřit teploměrem).',
  'Pasterovat: beginu otočit kohoutkem dolů a nechat stát 5 minut.',
  'Šokově zchladit ve studené vodní lázni – do 2 hodin musí mít polévka pod 10 °C (změřit).'
]::text[], "procedure_checks" = ARRAY[
  'cibule zlatá, ne spálená',
  'brambory a tvrdá zelenina úplně měkké',
  'žádné kousky – musí projít kohoutkem',
  'stáčení při 75 °C',
  'pasterace kohoutkem dolů 5 minut',
  'do 2 hodin pod 10 °C'
]::text[] WHERE "slug" = 'dynova-polevka';
--> statement-breakpoint
UPDATE "recipes" SET "procedure_steps" = ARRAY[
  'Oloupat cibuli a nakrájet ji na kostičky.',
  'Na olivovém oleji osmažit cibuli dozlatova.',
  'Přidat oloupané brambory a česnek nakrájené na kostky.',
  'Zalít čistou filtrovanou vodou, přivést k varu a osolit (mořská sůl).',
  'Vařit, dokud nejsou brambory úplně měkké, pak přidat špenát a krátce povařit.',
  'Přidat koření: kmín mletý a majoránku. Nechat chvíli odstát.',
  'Přidat dýňový olej.',
  'Rozmixovat úplně dohladka, aby prošla kohoutkem.',
  'Přidat kokosové mléko.',
  'Úplně nakonec přidat vitamin C.',
  'Polévku horkou stočit do beginy při 75 °C (změřit teploměrem).',
  'Pasterovat: beginu otočit kohoutkem dolů a nechat stát 5 minut.',
  'Šokově zchladit ve studené vodní lázni – do 2 hodin musí mít polévka pod 10 °C (změřit).'
]::text[], "procedure_checks" = ARRAY[
  'cibule zlatá, ne spálená',
  'brambory a tvrdá zelenina úplně měkké',
  'žádné kousky – musí projít kohoutkem',
  'stáčení při 75 °C',
  'pasterace kohoutkem dolů 5 minut',
  'do 2 hodin pod 10 °C'
]::text[] WHERE "slug" = 'spenatova-polevka';
--> statement-breakpoint
UPDATE "recipes" SET "procedure_steps" = ARRAY[
  'Oloupat cibuli a nakrájet ji na kostičky.',
  'Na olivovém oleji osmažit cibuli dozlatova.',
  'Přidat oloupané brambory, kořen petržele a červenou řepu nakrájené na kostky.',
  'Zalít čistou filtrovanou vodou, přidat pasírovaná rajčata a rajčatový protlak, přivést k varu a osolit (mořská sůl).',
  'Vařit, dokud nejsou brambory, petržel a řepa úplně měkké.',
  'Přidat třtinový cukr. Nechat chvíli odstát.',
  'Rozmixovat úplně dohladka, aby prošla kohoutkem.',
  'Přidat kokosové mléko.',
  'Přidat esenciální olej bazalka.',
  'Úplně nakonec přidat vitamin C.',
  'Polévku horkou stočit do beginy při 75 °C (změřit teploměrem).',
  'Pasterovat: beginu otočit kohoutkem dolů a nechat stát 5 minut.',
  'Šokově zchladit ve studené vodní lázni – do 2 hodin musí mít polévka pod 10 °C (změřit).'
]::text[], "procedure_checks" = ARRAY[
  'cibule zlatá, ne spálená',
  'brambory a tvrdá zelenina úplně měkké',
  'žádné kousky – musí projít kohoutkem',
  'stáčení při 75 °C',
  'pasterace kohoutkem dolů 5 minut',
  'do 2 hodin pod 10 °C'
]::text[] WHERE "slug" = 'rajcatova-polevka-s-repou';
--> statement-breakpoint
UPDATE "recipes" SET "procedure_steps" = ARRAY[
  'Oloupat cibuli a nakrájet ji na kostičky.',
  'Na olivovém oleji osmažit cibuli dozlatova.',
  'Přidat oloupané brambory, kořen petržele a česnek nakrájené na kostky.',
  'Zalít čistou filtrovanou vodou, přidat pasírovaná rajčata a rajčatový protlak, přivést k varu a osolit (mořská sůl).',
  'Vařit, dokud nejsou brambory a petržel úplně měkké.',
  'Přidat koření: hřebíček, kardamom, libeček, černý pepř a třtinový cukr. Nechat chvíli odstát.',
  'Rozmixovat úplně dohladka, aby prošla kohoutkem.',
  'Přidat kokosové mléko.',
  'Přidat esenciální olej bazalka.',
  'Úplně nakonec přidat vitamin C.',
  'Polévku horkou stočit do beginy při 75 °C (změřit teploměrem).',
  'Pasterovat: beginu otočit kohoutkem dolů a nechat stát 5 minut.',
  'Šokově zchladit ve studené vodní lázni – do 2 hodin musí mít polévka pod 10 °C (změřit).'
]::text[], "procedure_checks" = ARRAY[
  'cibule zlatá, ne spálená',
  'brambory a tvrdá zelenina úplně měkké',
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
  'Přidat oloupané brambory a česnek nakrájené na kostky.',
  'Zalít čistou filtrovanou vodou, přidat rajčatový protlak, přivést k varu a osolit (mořská sůl).',
  'Vařit, dokud nejsou brambory úplně měkké.',
  'Přidat koření: sladkou a uzenou papriku, kmín, majoránku, chilli, černý pepř, skořici a lahůdkové droždí. Nechat chvíli odstát.',
  'Přidat dýňový olej.',
  'Rozmixovat úplně dohladka, aby prošla kohoutkem.',
  'Úplně nakonec přidat vitamin C.',
  'Polévku horkou stočit do beginy při 75 °C (změřit teploměrem).',
  'Pasterovat: beginu otočit kohoutkem dolů a nechat stát 5 minut.',
  'Šokově zchladit ve studené vodní lázni – do 2 hodin musí mít polévka pod 10 °C (změřit).'
]::text[], "procedure_checks" = ARRAY[
  'cibule zlatá, ne spálená',
  'brambory a tvrdá zelenina úplně měkké',
  'žádné kousky – musí projít kohoutkem',
  'stáčení při 75 °C',
  'pasterace kohoutkem dolů 5 minut',
  'do 2 hodin pod 10 °C'
]::text[] WHERE "slug" = 'gulasova-polevka-z-hlivy';
