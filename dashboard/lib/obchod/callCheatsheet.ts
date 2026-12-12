// Taháček k hovoru (Lucie 27. 11. 2026; 30. 11.: set sirupů 189 Kč + Zásilkovna je i pro kavárny, samotné vzorky neprodáváme) — krátká verze manuálu na jednu stránku,
// zobrazená nahoře na stránce Manuál pro obchodníky a ke stažení jako PDF.
// Porce polévky s dopravou se počítá stejně jako na webu (aktuální palivový příplatek).
import { renderDocument, type DocLine } from "@/lib/eshop/legal/termsPdf";
import { kc, soupPortionRows } from "@/lib/eshop/portionPrices";

export const CALL_CHEATSHEET_TITLE = "Taháček k hovoru";
export const CALL_CHEATSHEET_PDF_FILENAME = "Begina-tahacek-k-hovoru.pdf";

export type CheatsheetSection = {
  title: string;
  tone?: "warning";
  /** Odstavce bez odrážky. */
  paragraphs?: string[];
  items?: string[];
};

const soupPortion = () => kc(soupPortionRows([3])[0].perPortionKc);
// Polévka s sebou (Lucie 2. 12. 2026) – stejná cena jako na begina.cz/polevka-s-sebou (5 × 3 l)
const toGoPortion = () => `${Math.round(soupPortionRows([5])[0].perPortionKc)} Kč`;

export function callCheatsheetSections(): CheatsheetSection[] {
  return [
    {
      title: "Cíl hovoru",
      paragraphs: [
        "Jediný cíl: první objednávka na begina.cz. Buď první begina 3 l – k ní si vyberou 2 vzorky polévek po 200 ml a 2 vzorky sirupů po 100 ml zdarma (jen jednou na zákazníka, e-shop hlídá e-mail, telefon i IČO) –, nebo Ochutnávka polévek 3 × 450 ml (299 Kč osobní odběr, 566 Kč s chlazenou dopravou), nebo Ochutnávkový set sirupů 5 × 100 ml (189 Kč, se Zásilkovnou 278 Kč). Set i Ochutnávku polévek si může koupit kdokoli a kolikrát chce.",
        "Ceny včetně dopravy jsou na begina.cz/pro-kavarny – pošli zákazníkovi tenhle odkaz.",
        "Samotné vzorky (bez beginy) neprodáváme – vzorky jsou jen k begině 3 l.",
      ],
    },
    {
      // 2. 12. 2026 (Lucie): polévka s sebou v kelímku = hlavní chyták pro kavárny; hlavní zpráva je pára z kávovaru (video), mikrovlnka jen při námitce
      title: "NOVINKA: Polévka s sebou – hlavní chyták",
      paragraphs: [
        "Hlavní věta: „Kávovar už máte. Polévku ohřejete párou za chvilku, bez kuchyně – a prodáte ji v kelímku s sebou.“",
        `Jak to funguje: natočit z beginy porci 250–300 ml do konvičky → ohřát párou z kávovaru → nalít do papírového kelímku 350 ml s víčkem → prodat. Porce od ${toGoPortion()} včetně chlazené dopravy (při objednávce 5 × 3 l). Zeptej se: „Za kolik byste ji prodávali?“`,
        "Když se kavárna ptá, jestli mléko nebude chutnat po polévce: trysku hned po ohřevu otřít vlhkým hadříkem a krátce odpustit, stejně jako po mléce. Ideálně mít jednu konvičku jen na polévku.",
        "Ukaž video na begina.cz (úvodní stránka) a pošli odkaz begina.cz/polevka-s-sebou. Kelímky si kavárna kupuje u svého dodavatele obalů, k první objednávce přibalíme leták do výlohy.",
      ],
    },
    {
      // 2. 12. 2026 (Lucie): cílíme i na stánkaře na trzích (vánoční, farmářské)
      title: "NOVINKA: Stánkaři na trzích",
      paragraphs: [
        "Hlavní věta: „Bez kuchyně a bez vaření na místě – polévku nalijete do ohřívače nebo hrnce a celý den naléváte do kelímků.“",
        "Zeptej se: Na jakých trzích stojíte a kdy? Máte ohřívač nebo hrnec a chladicí box? Za kolik byste porci prodávali? Mají povolený prodej potravin (jejich věc, ale zeptej se).",
        "Námitka „nemám chlazení“ → „Polévku je potřeba držet do 4 °C – na stánku stačí chladicí box s ledovými vložkami. Po otevření vydrží v chladu 14 dní, takže pokryje i dva víkendy trhů.“ Odkaz: begina.cz/polevka-s-sebou.",
        // 3. 12. 2026 (Lucie): stánek sami NECHCEME – pořadatele trhů žádáme, ať nabídku pošlou stánkařům
        "Pořadatel trhu (ne stánkař): „Stánek nechceme – chceme vašim prodejcům občerstvení nabídnout nový produkt, polévku s sebou v kelímku. Přepošlete jim náš e-mail, nebo mi dáte kontakt na ty, kdo prodávají jídlo a pití?“ Zapiš jméno, e-mail a kolik je tam stánků s jídlem.",
        "Cena pro stánkaře: porce 250 ml od 36 Kč vč. chlazené dopravy (při 5 × 3 l). Nejprodávanější: Dýňová polévka, Kulajda, Tomatová polévka. K první begině 2 vzorky polévek + 2 vzorky sirupů zdarma.",
      ],
    },
    {
      title: "1. Úvod (10 vteřin)",
      paragraphs: [
        "„Dobrý den, tady Jarda (Jarin) z Beginy – děláme chlazené polévky a sirupy ve 3l balení s kohoutkem pro kavárny. Máte prosím minutu?“ U staršího leadu: „Před časem jste se zajímal/a o naše polévky, navazuju na to.“",
      ],
    },
    {
      title: "2. Tři otázky",
      items: [
        "Kolik polévek denně prodáte (nebo byste chtěli prodávat)?",
        "Jak to řešíte dnes – vaříte sami, nebo kupujete? Co vám na tom vadí?",
        "Kam vám můžu poslat odkaz na první objednávku se vzorky?",
      ],
    },
    {
      title: "3. Argumenty (vyber 1–2)",
      items: [
        "Bez práce: polévku jen ohřát, sirup naředit. Z kohoutku natočíte jen objednanou porci.",
        "Po otevření vydrží v lednici: polévky 14 dní, sirupy 3 měsíce.",
        `Porce polévky 250 ml od ${soupPortion()} včetně chlazené dopravy (při objednávce 3 × 3 l).`,
        "Polévky už přes rok objednávají kavárny v centru Prahy (kavárnu nejmenovat).",
        "Polévky a nealko nápoje jsou 100% rostlinné. Chlazená doprava po celé ČR.",
      ],
    },
    {
      title: "Konzervanty – říkat přesně",
      tone: "warning",
      paragraphs: [
        "„Konzervanty nepřidáváme. Jediné, co přidáváme, je vitamin C jako antioxidant.“ Nikdy neříkat „žádná éčka“ (kokosové mléko, pasírovaná rajčata a Aperol je obsahují). Detaily v podrobném manuálu.",
      ],
    },
    {
      title: "4. Námitky",
      items: [
        `„Je to drahé.“ → „Porce 250 ml vychází od ${soupPortion()} i s dopravou. Za kolik prodáváte polévku?“`,
        "„Vaříme si sami.“ → „K první begině máte 2 vzorky polévek a 2 sirupů zdarma – porovnejte.“",
        "„Tryskou polévku nechci, pak mi smrdí mléko.“ → „Trysku po polévce jen odpustíte a otřete jako po každém mléce. Polévka se ohřívá ve vlastní konvičce, ne v té na mléko. A kdo nechce, ohřeje ji v mikrovlnce.“",
        "„Nemáme kuchyň / nevaříme.“ → „Právě proto – nic nevaříte, jen natočíte, ohřejete párou a prodáte.“",
        "„Teď ne.“ → „Kdy vám mám zavolat?“ – a zapiš přesný termín.",
        "„Pošlete e-mail.“ → Pošli odkaz begina.cz/pro-kavarny a domluv termín dalšího hovoru.",
      ],
    },
    {
      title: "5. Po hovoru – povinně do MojeBeginy",
      items: [
        "WhatsApp jen se souhlasem: během hovoru se zeptej „Můžu vám teď poslat krátké video na WhatsApp, na číslo, na které vám volám?“ Ano → zelené tlačítko v leadu a Odeslat. Ne → nic neposílej, nabídni e-mail.",
        "Hned po KAŽDÉM hovoru zapiš do leadu zpětnou vazbu: co zákazník chce, co jsi slíbil, námitky, ceny. Podle toho mu připravíme e-mail – bez zápisu žádný e-mail nebude.",
        "Výsledek hovoru + odkud nás zná.",
        "Další krok a datum – žádný lead bez termínu.",
        "Hned SMS nebo e-mail s odkazem begina.cz/pro-kavarny.",
      ],
    },
    {
      title: "Kadence a rytmus",
      paragraphs: [
        "Max. 5 kontaktů: den 1 hovor + SMS/e-mail → den 3 → den 10 → den 20 poslední e-mail → pak jen newsletter. Volat 9:30–11:00 a 14:00–16:00. Cíl: Jarda 4 hovory denně, Jarin 4.",
      ],
    },
  ];
}

/** Font PDF nemá šipky — v PDF je nahradí pomlčka. */
const pdfSafe = (t: string) => t.replace(/→/g, "–");

export function callCheatsheetDocument(): DocLine[] {
  const lines: DocLine[] = [{ kind: "text", style: "title", text: `Begina – ${CALL_CHEATSHEET_TITLE.toLowerCase()}`, indent: 0 }];
  for (const section of callCheatsheetSections()) {
    lines.push({ kind: "text", style: "heading", text: pdfSafe(section.title), indent: 0 });
    for (const p of section.paragraphs ?? []) lines.push({ kind: "text", style: "body", text: pdfSafe(p), indent: 0 });
    for (const item of section.items ?? []) lines.push({ kind: "text", style: "body", text: pdfSafe(item), indent: 14, marker: "•" });
  }
  return lines;
}

export async function callCheatsheetPdf(now: Date = new Date()): Promise<Uint8Array> {
  return renderDocument(callCheatsheetDocument(), {
    header: `Begina – ${CALL_CHEATSHEET_TITLE.toLowerCase()}`,
    title: `Begina – ${CALL_CHEATSHEET_TITLE.toLowerCase()}`,
    subject: "Krátký postup k hovoru s kavárnou nebo bistrem",
    fixedDate: now,
  });
}
