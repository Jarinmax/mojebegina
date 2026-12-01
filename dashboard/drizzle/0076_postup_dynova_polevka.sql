-- Postup výroby Dýňové polévky (Jarin 1. 12. 2026, schváleno v chatu) — ukáže se u každé várky
-- i v kartě brigádníka. Jen když recept postup ještě nemá (ruční úpravy se nepřepíšou).
UPDATE "recipes" SET "procedure_steps" = ARRAY[
  'Do hrnce dát olivový olej a rozehřát.',
  'Přidat oloupanou nakrájenou cibuli a smažit dozlatova.',
  'Přidat brambory, kořen petržele a dýni Hokkaido – vše oloupané a nakrájené na kostky.',
  'Zalít čistou filtrovanou vodou.',
  'Vařit doměkka (asi 20–25 minut).',
  'Přidat zázvor, muškátový oříšek, hřebíček, chilli, lahůdkové droždí, třtinový cukr a sůl.',
  'Přilít kokosové mléko a krátce povařit.',
  'Rozmixovat úplně dohladka, aby prošla kohoutkem.',
  'Přidat dýňový olej, grepovou šťávu, vitamin C a přírodní aroma.',
  'Ochutnat a případně dosolit.',
  'Horkou naplnit do begin.'
]::text[], "procedure_checks" = ARRAY[
  'cibule zlatá, ne spálená',
  'zelenina úplně měkká',
  'žádné kousky – musí projít kohoutkem',
  'finální objem 3 l na beginu'
]::text[] WHERE "slug" = 'dynova-polevka' AND "procedure_steps" IS NULL;
