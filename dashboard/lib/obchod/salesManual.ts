// Text manuálu pro obchodníky (Lucie 20. 11. 2026) — přepis PDF
// „Begina – manuál pro obchodníky“, ať se dá číst přímo v MojeBegina i na
// mobilu při hovoru. Při nové verzi PDF upravit i tenhle text, datum a
// lib/obchod/salesManualPdf.ts.
import { kc, soupPortionRows, syrupDrinkRows } from "@/lib/eshop/portionPrices";

export type ManualSection = {
  title: string;
  /** Zvýraznění sekce (např. „Nikdy neříkat“). */
  tone?: "warning";
  items: { text: string; note?: string }[];
};

export const SALES_MANUAL_TITLE = "Begina – manuál pro obchodníky";
export const SALES_MANUAL_SUBTITLE = "Co říkat kavárnám a bistrům při hovorech na leady";
export const SALES_MANUAL_UPDATED = "2. 12. 2026";

export const SALES_MANUAL_SECTIONS: ManualSection[] = [
  {
    // 2. 12. 2026 (Lucie): nový hlavní chyták pro kavárny – polévka s sebou v kelímku (stránka begina.cz/polevka-s-sebou)
    title: "Novinka: Polévka s sebou v kelímku – hlavní chyták",
    items: [
      {
        text: "Hlavní věta do každého hovoru: „Kávovar už máte. Polévku ohřejete párou za chvilku, bez kuchyně – a prodáte ji v kelímku s sebou.“",
        note: "Přesně to ukazuje video na úvodní stránce begina.cz – ukaž ho nebo pošli odkaz. Mikrovlnku zmiňuj jen jako odpověď na námitku.",
      },
      { text: "Postup pro kavárnu: natočit z beginy porci 250–300 ml do vlastní konvičky → ohřát párou z kávovaru → nalít do papírového kelímku 350 ml s víčkem → prodat." },
      { text: "Když se kavárna ptá, jestli mléko nebude chutnat po polévce: trysku hned po ohřevu otřít vlhkým hadříkem a krátce odpustit, stejně jako po mléce. Ideálně mít jednu konvičku jen na polévku." },
      {
        get text() {
          return `Porce polévky vychází od ${Math.round(soupPortionRows([5])[0].perPortionKc)} Kč včetně chlazené dopravy (při objednávce 5 × 3 l, begina 3 l = 12 porcí). Ptej se: „Za kolik byste ji prodávali?“ – rozdíl je jejich zisk bez vaření.`;
        },
      },
      { text: "Nejlépe se prodávají: Dýňová polévka, Kulajda, Tomatová polévka. Po otevření vydrží v lednici 14 dní – stačí prodat necelou porci denně." },
      { text: "Kelímky neprodáváme – kavárna je koupí u svého dodavatele obalů (papírový kelímek 350 ml s víčkem na horké nápoje – porce 250–300 ml se vejde s rezervou; polévka je hladká, dá se pít rovnou z kelímku za chůze). K první objednávce přibalíme leták do výlohy „Polévka s sebou“." },
      {
        text: "Námitka „Tryskou polévku nechci, pak mi smrdí mléko“: „Trysku po polévce jen odpustíte a otřete jako po každém mléce. Polévka se ohřívá ve vlastní konvičce, ne v té na mléko. A kdo nechce, ohřeje ji v mikrovlnce.“",
      },
      { text: "Odkaz do SMS / e-mailu po hovoru: begina.cz/polevka-s-sebou" },
    ],
  },
  {
    // 2. 12. 2026 (Lucie): cílíme i na stánkaře na trzích
    title: "Novinka: Stánkaři na trzích",
    items: [
      {
        text: "Hlavní věta: „Bez kuchyně a bez vaření na místě – polévku nalijete do ohřívače nebo hrnce a celý den naléváte do kelímků.“",
        note: "Stánek většinou nemá kávovar s párou – pára je hlavní zpráva jen pro kavárny.",
      },
      { text: "Kde hledat: vánoční a farmářské trhy, festivaly, food trucky. Kontakty přes organizátory trhů a přímo obcházením stánků." },
      { text: "Zeptej se: na jakých trzích a kdy stojí, jestli mají ohřívač nebo hrnec a chladicí box, za kolik by porci prodávali a jestli mají povolený prodej potravin (jejich věc, ale zeptej se)." },
      { text: "Námitka „nemám chlazení“: „Polévku je potřeba držet do 4 °C – na stánku stačí chladicí box s ledovými vložkami. Po otevření vydrží v chladu 14 dní, takže pokryje i dva víkendy trhů.“" },
      { text: "Odkaz po hovoru: begina.cz/polevka-s-sebou" },
    ],
  },
  {
    title: "Hlavní argumenty",
    items: [
      {
        text: "Polévky Begina už přes rok objednávají kavárny v centru Prahy a naše sirupy nalévají kavárny i bistra.",
        note: "Konkrétní kavárnu nejmenovat – nemáme jejich souhlas.",
      },
      {
        text: "Z kohoutku natočíte vždy jen objednanou porci. Po otevření vydrží v lednici: polévky, čaje a alkoholické koktejly 14 dní, sirupy 3 měsíce, ovocné nápoje a Malinový svařák – nealko jen 5 dní, Ochutnávka polévek 3 × 450 ml 5 dní.",
      },
      { text: "Bez práce: polévku stačí ohřát, sirup naředit a ostatní nápoje jsou hotové k podávání." },
      {
        get text() {
          // s dopravou ze stejného výpočtu jako web (aktuální palivový příplatek); PDF se generuje
          // při stažení, takže sedí s webem ten den (Lucie 24. 11. 2026)
          return `Spočítané porce včetně chlazené dopravy (při objednávce 3 × 3 l): polévka 250 ml od ${kc(soupPortionRows([3])[0].perPortionKc)}, nápoj ze sirupu 200 ml od ${kc(syrupDrinkRows([3])[0].perPortionKc)}. Stejné ceny jsou na begina.cz na stránce Pro kavárny.`;
        },
      },
      { text: "100% rostlinné polévky a nealko nápoje – vhodné pro vegany i vegetariány." },
      { text: "Z čisté filtrované vody, recepty z vlastní kuchyně." },
      { text: "Chlazená doprava po celé ČR, osobní odběr ve Viticích. Ochutnat se dá v Zahradním bistru Begina, Vitice 119, 281 06 Vitice." },
    ],
  },
  {
    title: "Konzervanty – říkat přesně takhle",
    items: [
      { text: "„Konzervanty nepřidáváme. Jediné, co přidáváme, je vitamin C jako antioxidant.“" },
      {
        text: "Nikdy neříkat „žádná éčka“. Vitamin C je sám éčko (E 300) a kokosové mléko v Dýňové polévce, Kulajdě, Špenátové polévce, Tomatové polévce a Rajčatové polévce s červenou řepou obsahuje emulgátor E 435 (Gulášová polévka z hlívy ústřičné kokosové mléko nemá).",
      },
      {
        text: "V Tomatové polévce a Rajčatové polévce s červenou řepou je kyselina citronová z pasírovaných rajčat. Sami ji nepřidáváme, ale u těchto dvou polévek proto „bez konzervantů“ neříkáme. U ostatních polévek ano (rozhodnutí Lucie 25. 11. 2026).",
      },
      { text: "U alkoholických koktejlů: ve Svařáku Deluxe jsou siřičitany z vína, v Lady Carneval barviva E 110 a E 124 z Aperolu. Sami nic z toho nepřidáváme." },
      { text: "U Lady Carneval nikdy neříkat „bez umělých barviv“." },
    ],
  },
  {
    title: "Cukr a oleje",
    items: [
      { text: "Kde sladíme, tam jen třtinovým cukrem, ne bílým (kupovaný Aperol v Lady Carneval má vlastní cukr)." },
      { text: "Ovocné nápoje jsou bez přidaného cukru, obsahují jen přirozené cukry z ovoce." },
      { text: "Do polévek používáme jen olivový a dýňový olej – žádný slunečnicový, řepkový ani jiný levný olej." },
      { text: "Neříkat „extra panenský“ – u olivového oleje to neplatí." },
    ],
  },
  {
    title: "Ceny (orientačně, platí ceny na begina.cz)",
    items: [
      { text: "Polévky: 379 Kč za 3 l (až 12 porcí po 250 ml)." },
      { text: "Sirupy: 549 nebo 499 Kč za 3 l (až 150 nápojů), 159 Kč za 500 ml (teď vyprodané), 199 Kč za 650 ml (doprodej, jen Zázvorový sirup a Lipový sirup)." },
      { text: "Čaje: 249–289 Kč za 3 l. Ovocné nápoje: 349 Kč, Malinový svařák – nealko 399 Kč." },
      { text: "Alkoholické koktejly: 799 Kč za 3 l, Svařák Deluxe 499 Kč za 3 l." },
    ],
  },
  {
    title: "Vzorky a ochutnávky",
    items: [
      { text: "K první begině 3 l (polévka, sirup, Svařák Deluxe, Lady Carneval): 2 vzorky polévek a 2 vzorky sirupů zdarma. Bez IČO, jen jednou na zákazníka – e-shop to hlídá podle e-mailu, telefonu a IČO (2. 12. 2026). Kdo je už dostal, má další vzorky po 49 Kč." },
      { text: "Všechny ceny včetně dopravy jsou vypsané na begina.cz/pro-kavarny – pošlete zákazníkovi rovnou tenhle odkaz." },
      { text: "Další vzorky k begině po 49 Kč. Vybírají se na begina.cz na stránce Pro kavárny." },
      { text: "Bez beginy: Ochutnávka polévek 3 × 450 ml (299 Kč osobní odběr ve Viticích, 566 Kč s chlazenou dopravou) a Ochutnávkový set sirupů 5 × 100 ml (189 Kč, se Zásilkovnou 278 Kč). Pro kavárny, bistra i domácnosti, kdykoli a opakovaně." },
      { text: "Samotné vzorky (bez beginy) neprodáváme – vzorky jsou jen k begině 3 l. Nikdy neříkat, že prodáváme jen vzorky po 49 Kč." },
    ],
  },
  {
    title: "Jak objednat",
    items: [
      { text: "Objednávají sami na e-shopu begina.cz. IČO vyplní, jen když chtějí nakupovat na firmu." },
      { text: "Posíláme chlazenou přepravou po celé ČR, nebo osobní odběr ve Viticích." },
      { text: "Sirupy jdou i Zásilkovnou: 1–4 sáčky, ochutnávkový set nebo jedna begina sirupu 3 l (za 89 Kč, krabice je v ceně)." },
      {
        text: "Partnerský program podle zboží za minulý měsíc (bez dopravy): nad 5 000 Kč sleva 3 %, nad 8 000 Kč 5 %, nad 12 000 Kč 7 %, nad 20 000 Kč individuální dohoda.",
      },
      { text: "Odpovědi na časté dotazy jsou na webu v menu O nás → Časté otázky." },
    ],
  },
  {
    title: "Po každém hovoru – povinně zpětná vazba do leadu",
    items: [
      { text: "Hned po každém hovoru zapište do leadu v MojeBegina zpětnou vazbu: co zákazník chce, co jste domluvili nebo slíbili, námitky, ceny a další krok s datem." },
      { text: "Podle zápisu připravíme zákazníkovi e-mail. Bez zápisu e-mail nepřipravíme a zákazník nám uteče." },
      { text: "WhatsApp posílejte jen se souhlasem. Během hovoru se zeptejte: „Můžu vám teď poslat krátké video na WhatsApp, na číslo, na které vám volám?“ Když řekne ano, klikněte v leadu na zelené tlačítko WhatsApp a zmáčkněte Odeslat. Když řekne ne, nic neposílejte a nabídněte e-mail." },
    ],
  },
  {
    title: "Nikdy neříkat",
    tone: "warning",
    items: [
      { text: "Žádná zdravotní tvrzení: „na imunitu“, „léčí“, „detox“, „zdravé“, „dodá energii“." },
      {
        text: "Alkoholické koktejly a Svařák Deluxe neoznačovat jako „rostlinné“ a jsou jen pro dospělé (18+).",
        note: "Proč: víno ve Svařáku Deluxe se při výrobě může čiřit živočišnými látkami (vaječný bílek, želatina, mléčná bílkovina) a my kupujeme pokaždé jiné víno, takže to nevíme jistě. Pro jednoduchost proto „rostlinné“ píšeme jen u polévek a nealko nápojů.",
      },
      { text: "Nesrovnávat se jménem s konkurencí." },
      { text: "Produkty vždy přesnými názvy z e-shopu (např. „Gulášová polévka z hlívy ústřičné“)." },
    ],
  },
];
