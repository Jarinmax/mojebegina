// Stránky pro konkrétní dotazy ve vyhledávačích a AI (zadání Lucie 20. 11. 2026):
// krátký úvod, výhody, 4–6 otázek a odpovědí, odkazy na produkty a na ochutnávku.
// Texty JEN z údajů, které už na webu jsou (úvody kategorií v katalogu, cafePage.ts,
// ceny a počty porcí z katalogu). Nikdy „bez lepku“ ani „bezlepkové“, žádná zdravotní
// tvrzení, alkohol se nepropaguje jako rostlinný. Vykání, názvy produktů přesně z e-shopu.
// Ze stejných otázek se skládá FAQPage JSON-LD (seo.ts → faqJsonLd).
import { CAFE_PATH } from "./cafePage";
import type { FaqItem } from "./faq";

export type LandingLink = { label: string; href: string };
export type LandingPage = {
  path: string;
  /** Nadpis H1 a titulek stránky. */
  title: string;
  description: string;
  intro: string[];
  benefits: { title: string; text: string }[];
  faq: FaqItem[];
  /** Odkazy na produkty a kategorie (přesné názvy z e-shopu). */
  links: LandingLink[];
  /** Cena porce včetně dopravy (polévky pro kavárny, 22. 11. 2026). */
  priceTable?: { title: string; rows: PortionPriceRow[]; note: string; kind?: "soup" | "syrup" };
  /** Tlačítka pod úvodem místo jednoho „Chci ochutnávku do provozu“. */
  ctas?: LandingLink[];
};

export * from "./portionPrices";
import { ZASILKOVNA_STANDARD_KC } from "./zasilkovna";
import { SOUP_PORTIONS, SOUP_PRICE_KC, SYRUP_PRICE_KC, kc, soupPortionRows, soupShippingFromKc, syrupDrinkRows, syrupExampleLine, syrupModelLine, type PortionPriceRow } from "./portionPrices";

function syrupPriceNote(): string {
  return `Počítáno s nejlevnější beginou sirupu 3 l za ${kc(SYRUP_PRICE_KC)} (zázvorový, ibiškový, šípkový), bez slevy. Nápoj = 20 ml sirupu doplněných vodou na 200 ml. Doprava podle hmotnosti zásilky. Jednu beginu sirupu 3 l pošleme i Zásilkovnou za ${kc(ZASILKOVNA_STANDARD_KC)}. Osobní odběr ve Viticích u Kolína je po domluvě zdarma.`;
}

/** Texty s cenou dopravy se skládají až při zobrazení (aktuální palivový příplatek). */
function soupPriceNote(): string {
  return `Tři litry polévky stojí ${kc(SOUP_PRICE_KC)} a vystačí na ${SOUP_PORTIONS} porcí po 250 ml. Doprava začíná na ${kc(soupShippingFromKc())} za celou zásilku a řídí se celkovou hmotností objednávky. Příklady platí bez slevy, v pásmu dopravy do 14,99 kg. Osobní odběr ve Viticích u Kolína je po domluvě zdarma.`;
}
function soupPortionAnswer(): string {
  return `Polévka v begině 3 l stojí ${kc(SOUP_PRICE_KC)} a vystačí na ${SOUP_PORTIONS} porcí po 250 ml – samotná porce vychází na 31,58 Kč. ${soupPortionRows().map((row) => `${row.order} (${row.portions} porcí) stojí s dopravou ${kc(row.totalKc)}, porce ${kc(row.perPortionKc)}`).join("; ")}.`;
}
const PORTION_QUESTION = "Kolik stojí porce polévky včetně dopravy?";

const TASTING = { label: "Vyzkoušet Beginu v provozu", href: CAFE_PATH };
export const LANDING_TASTING_LINK = TASTING;

const DELIVERY_ANSWER =
  "Ano. Doručujeme chlazenou přepravou po celé České republice, cena se řídí hmotností objednávky. Objednávku si můžete po domluvě vyzvednout i osobně v Zahradním bistru Begina ve Viticích u Kolína.";
const ORDER_ANSWER =
  "Objednáte přímo na e-shopu begina.cz, na firmu i s IČO. Ceny jsou stejné jako na e-shopu a při pravidelném odběru získáte slevu 3 až 7 % v partnerském programu.";
const TASTING_ANSWER =
  "K první třílitrové begině Vám přibalíme 2 vzorky polévek a 2 vzorky sirupů zdarma. Platí k jakékoli begině 3 l kromě čajů, pro kavárny, bistra i domácnosti. Dárek získáte jednou, i když v první objednávce koupíte víc begin. K begině si můžete přidat i další vzorky za 49 Kč za kus: polévky, sirupy, koktejly (jen pro osoby starší 18 let) a ovocné nápoje. Pošleme chlazenou přepravou, nebo si objednávku vyzvednete ve Viticích u Kolína. Chcete ochutnat jen sirupy? Vyberte si 5 příchutí v Ochutnávkovém setu sirupů 5 × 100 ml.";

const product = (label: string, slug: string): LandingLink => ({ label, href: `/produkt/${slug}` });

export const LANDING_PAGES: LandingPage[] = [
  {
    path: "/polevky-pro-kavarny",
    title: "Dodavatel polévek pro kavárny a bistra – velkoobchod po celé ČR",
    // Texty podle dokumentu ChatGPT „SEO pro kavárny“ (Lucie 22. 11. 2026): „doručíme“, ne „dovážíme“.
    description: "Hotové polévky do kaváren a bister. Z jednoho balení připravíte 12 porcí po 250 ml. Posíláme chlazeně po celé ČR. K první begině 2 vzorky polévek a 2 vzorky sirupů na ochutnání zdarma.",
    intro: [
      "Do kaváren a bister po celé České republice doručujeme hotové rostlinné polévky z čisté filtrované vody. Na polední menu si můžete vybrat třeba kulajdu, dýňovou polévku nebo gulášovou polévku z hlívy ústřičné.",
      "Každou polévku Vám pošleme chlazenou ve 3l balení s kohoutkem. Když si host objedná, natočíte jednu porci, ohřejete ji a podáváte.",
    ],
    ctas: [
      { label: "Objednat první beginu + 4 vzorky zdarma", href: `${CAFE_PATH}#ochutnavka` },
      { label: "Domluvit dodávky polévek", href: `${CAFE_PATH}#napiste-nam` },
    ],
    priceTable: {
      title: "Kolik stojí porce včetně dopravy?",
      rows: [],
      note: "",
    },
    benefits: [
      { title: "Bez práce", text: "Polévku stačí ohřát a podávat." },
      { title: "Žádné zbytky", text: "Natočíte vždy jen tolik, kolik právě potřebujete, zbytek počká v lednici. Po otevření vydrží v lednici 14 dní." },
      { title: "Spočítané porce", text: "Begina 3 l za 379 Kč vystačí až na 12 porcí po 250 ml – porce od 36 Kč včetně chlazené dopravy (při 5 beginách bez krabice)." },
      { title: "Doprava po celé ČR", text: "Chlazená přeprava až k vám, nebo osobní odběr ve Viticích u Kolína." },
    ],
    faq: [
      // 22. 11. 2026 (Lucie): dvě podobné otázky o dopravě spojené do jedné
      { question: "Jak posíláte polévky do kavárny?", answer: "Polévky posíláme chlazeně po celé ČR. Před doručením se Vám ozve dopravce. Cena závisí na hmotnosti zásilky. Po domluvě si můžete objednávku zdarma vyzvednout ve Viticích u Kolína." },
      {
        question: PORTION_QUESTION,
        answer: "",
      },
      { question: "Kdy polévky dorazí?", answer: "Objednávky obvykle odesíláme během pár pracovních dnů. Nejpozději je odešleme do 5 pracovních dnů od připsání platby. Jiný termín může být uveden u výrobku nebo při objednávce, případně se na něm domluvíme." },
      { question: "Jak dlouho vydrží polévka po otevření?", answer: "Polévku skladujte v lednici do 4 °C před otevřením i po něm. Beginu 3 l s kohoutkem spotřebujte po otevření do 14 dnů. Malý sáček (ochutnávka 450 ml, vzorek 200 ml) spotřebujte po otevření do 5 dnů. Vždy rozhoduje datum „Spotřebujte do“ na obalu – otevřením nezačíná nová lhůta, která by ho přesáhla." },
      { question: "Jak ochutnat polévky a sirupy do provozu?", answer: TASTING_ANSWER },
    ],
    links: [
      { label: "Čerstvé polévky – celá nabídka", href: "/kategorie/polevky" },
      product("Dýňová polévka", "dynova-polevka"),
      product("Kulajda", "kulajda"),
      product("Tomatová polévka", "rajcatova-polevka"),
      product("Rajčatová polévka s červenou řepou", "rajcatova-polevka-s-cervenou-repou"),
      product("Gulášová polévka z hlívy ústřičné", "gulasova-polevka-z-hlivy-ustricne"),
      product("Špenátová polévka", "spenatova-polevka"),
    ],
  },
  {
    path: "/veganske-polevky",
    title: "Veganské polévky pro gastro – český výrobce",
    description: "Polévky Begina jsou z rostlinných surovin, bez masa a mléčných výrobků – vhodné pro vegany i vegetariány. V begině 3 l s kohoutkem, doprava po celé ČR.",
    intro: [
      "Všechny polévky Begina jsou z rostlinných surovin, bez masa a mléčných výrobků, vhodné pro vegany i vegetariány.",
      "Vaříme je ze zeleniny, bylinek, koření a čisté filtrované vody. Kavárnám a bistrům je posíláme chlazeně po celé ČR.",
    ],
    benefits: [
      { title: "100% rostlinné", text: "Polévky jsou vhodné pro vegany i vegetariány." },
      { title: "Z čisté filtrované vody", text: "Vaříme je ze zeleniny, bylinek, koření a čisté filtrované vody." },
      { title: "Bez práce", text: "Polévku stačí ohřát a podávat." },
      { title: "Žádné zbytky", text: "Natočíte vždy jen objednanou porci, zbytek po otevření vydrží v lednici 14 dní." },
    ],
    faq: [
      { question: "Jsou vaše polévky veganské?", answer: "Ano. Všechny polévky Begina jsou z rostlinných surovin, bez masa a mléčných výrobků, vhodné pro vegany i vegetariány." },
      { question: "Jaké veganské polévky nabízíte?", answer: "Dýňovou polévku, Kulajdu, Tomatovou polévku, Rajčatovou polévku s červenou řepou, Gulášovou polévku z hlívy ústřičné a Špenátovou polévku." },
      { question: "Kolik stojí porce polévky?", answer: "Polévka v begině 3 l stojí 379 Kč a vystačí až na 12 porcí po 250 ml – porce od 36 Kč včetně chlazené dopravy (při 5 beginách bez krabice)." },
      { question: "Dovezete polévky po celé ČR?", answer: DELIVERY_ANSWER },
      { question: "Jak ochutnat polévky a sirupy do provozu?", answer: TASTING_ANSWER },
    ],
    links: [
      { label: "Čerstvé polévky – celá nabídka", href: "/kategorie/polevky" },
      product("Dýňová polévka", "dynova-polevka"),
      product("Kulajda", "kulajda"),
      product("Gulášová polévka z hlívy ústřičné", "gulasova-polevka-z-hlivy-ustricne"),
      product("Špenátová polévka", "spenatova-polevka"),
    ],
  },
  {
    // Nová stránka pro dotaz „polévky bag-in-box / v třílitrovém balení“ (Lucie 4. 12. 2026, GEO).
    path: "/polevky-bag-in-box",
    title: "Polévky v bag-in-boxu 3 l pro gastro",
    description: "Hotové polévky v bag-in-boxu 3 l s kohoutkem od českého výrobce. 12 porcí po 250 ml, porce od 36 Kč včetně dopravy, po otevření 14 dní v lednici. Chlazená doprava po celé ČR, bez minimální objednávky.",
    intro: [
      "Begina je český výrobce hotových polévek pro kavárny, bistra a gastroprovozy. Polévky vyrábíme sami a plníme je do beginy – 3l balení s kohoutkem (bag-in-box).",
      "Beginu uložíte do lednice, při objednávce natočíte jednu porci, ohřejete ji a podáváte. Zbytek zůstává uzavřený v balení. Objednat můžete i jednu beginu, minimální objednávka není.",
    ],
    ctas: [
      { label: "Objednat první beginu + 4 vzorky zdarma", href: `${CAFE_PATH}#ochutnavka` },
      { label: "Domluvit dodávky polévek", href: `${CAFE_PATH}#napiste-nam` },
    ],
    priceTable: {
      title: "Kolik stojí porce včetně dopravy?",
      rows: [],
      note: "",
    },
    benefits: [
      { title: "3 l = 12 porcí", text: "Begina 3 l za 379 Kč vystačí až na 12 porcí po 250 ml – porce od 36 Kč včetně chlazené dopravy (při 5 beginách bez krabice)." },
      { title: "Natočíte jen porci", text: "Kohoutek pustí jen tolik, kolik potřebujete. Zbytek zůstává uzavřený v balení." },
      { title: "14 dní po otevření", text: "Otevřenou beginu skladujte v lednici do 4 °C a spotřebujte do 14 dnů." },
      { title: "Bez minimální objednávky", text: "Objednáte i jednu beginu, na firmu s IČO. Chlazená doprava po celé ČR." },
    ],
    faq: [
      { question: "Co je bag-in-box Begina?", answer: "Begina je měkké 3l balení s kohoutkem. Polévku z něj natočíte po porcích přímo z lednice, bez otevírání a přelévání celého balení." },
      { question: PORTION_QUESTION, answer: "" },
      { question: "Jak dlouho vydrží polévka po otevření?", answer: "Polévku skladujte v lednici do 4 °C před otevřením i po něm. Beginu 3 l s kohoutkem spotřebujte po otevření do 14 dnů. Vždy rozhoduje datum „Spotřebujte do“ na obalu." },
      { question: "Je nějaká minimální objednávka?", answer: "Ne. Objednat můžete i jednu beginu přímo na e-shopu begina.cz, na firmu i s IČO." },
      { question: "Dovezete polévky po celé ČR?", answer: DELIVERY_ANSWER },
      { question: "Jak ochutnat polévky a sirupy do provozu?", answer: TASTING_ANSWER },
    ],
    links: [
      { label: "Čerstvé polévky – celá nabídka", href: "/kategorie/polevky" },
      product("Dýňová polévka", "dynova-polevka"),
      product("Kulajda", "kulajda"),
      product("Tomatová polévka", "rajcatova-polevka"),
      product("Gulášová polévka z hlívy ústřičné", "gulasova-polevka-z-hlivy-ustricne"),
    ],
  },
  {
    path: "/bylinkove-sirupy-pro-kavarny",
    title: "Bylinkové sirupy pro kavárny a bary",
    get description() { return `Bylinkové sirupy Begina z bylinek, koření, třtinového cukru a čisté filtrované vody. Begina 3 l s kohoutkem až na 150 nápojů. ${syrupModelLine()}`; },
    intro: [
      "Bylinkové sirupy Begina vaříme z bylinek, koření, třtinového cukru a čisté filtrované vody. Bez umělých aromat a barviv.",
      "Z jednoho sirupu připravíte limonádu, horký nápoj i koktejl. Pro provoz je nejvýhodnější třílitrová begina s kohoutkem.",
    ],
    ctas: [{ label: "Objednat první beginu + 4 vzorky zdarma", href: `${CAFE_PATH}#ochutnavka` }],
    priceTable: { title: "Kolik vyjde nápoj včetně dopravy?", rows: [], note: "", kind: "syrup" },
    benefits: [
      { title: "Až 150 nápojů z beginy", get text() { return `Begina 3 l vystačí až na 150 nápojů. ${syrupModelLine()}`; } },
      { title: "Jednoduché ředění", text: "Na sklenici stačí 20 ml sirupu doplnit vodou na 200 ml – studenou na limonádu, horkou na čaj." },
      { title: "Žádné zbytky", text: "Natočíte vždy jen objednanou porci. Po otevření vydrží v lednici 3 měsíce." },
      { title: "Doprava po celé ČR", text: "Chlazená přeprava až k vám, nebo osobní odběr ve Viticích u Kolína." },
    ],
    faq: [
      { question: "Jak se sirup ředí?", answer: "Na sklenici stačí 20 ml sirupu doplnit vodou na 200 ml – studenou na limonádu, horkou na čaj. Hodí se i do koktejlů a do kuchyně." },
      { question: "Kolik nápojů je z jedné beginy?", get answer() { return `Z třílitrové beginy s kohoutkem připravíte až 150 nápojů. ${syrupModelLine()}`; } },
      { question: "Jak dlouho vydrží sirup po otevření?", answer: "Sirupy po otevření vydrží v lednici 3 měsíce." },
      { question: "Jak objednat sirupy do provozu?", answer: ORDER_ANSWER },
      { question: "Jak ochutnat polévky a sirupy do provozu?", answer: TASTING_ANSWER },
    ],
    links: [
      { label: "Bylinkové sirupy – celá nabídka", href: "/kategorie/sirupy" },
      product("Bylinkový sirup Šaman", "bylinny-sirup-saman"),
      product("Lipový sirup", "lipovy-sirup"),
      product("Zázvorový sirup", "zazvorovy-sirup"),
      product("Ibiškový sirup", "ibiskovy-sirup"),
      product("Šípkový sirup", "sipkovy-sirup"),
      product("Heřmánkový sirup", "hermankovy-sirup"),
      product("Meduňkový sirup s levandulí", "medunkovy-sirup-s-levanduli"),
    ],
  },
  {
    path: "/caje-a-limonady-pro-gastro",
    title: "Čaje a nápoje z kohoutku pro gastro",
    description: "Hotové čaje a ovocné nápoje v begině 3 l s kohoutkem pro kavárny, bistra a bary. Natočit, podávat ledové nebo ohřáté. Doprava po celé ČR.",
    intro: [
      "Čaje Begina jsou hotové nápoje uvařené z bylin a čajových lístků, oslazené třtinovým cukrem a dochucené citronem. Ovocné nápoje mícháme z ovocných šťáv a čisté filtrované vody, bez přidaného cukru – obsahují jen přirozeně přítomné cukry z ovoce.",
      "Oboje přijede v begině, 3l balení s kohoutkem. Z bylinkových sirupů si navíc připravíte limonády.",
    ],
    // vzorky čajů a ovocných nápojů v objednávce nejsou → dotaz přes formulář (dokument ChatGPT, Lucie 22. 11. 2026)
    ctas: [{ label: "Zeptat se na vzorky čajů a ovocných nápojů", href: `${CAFE_PATH}#napiste-nam` }],
    benefits: [
      { title: "Bez práce", text: "Čaj natočíte z beginy a podáte ledový, nebo ohřátý na horký čaj." },
      { title: "Žádné zbytky", text: "Čaje po otevření vydrží v lednici 14 dní, ovocné nápoje spotřebujte do 5 dnů." },
      { title: "Limonády ze sirupu", text: "20 ml bylinkového sirupu doplníte studenou vodou na 200 ml." },
      { title: "Doprava po celé ČR", text: "Chlazená přeprava až k vám, nebo osobní odběr ve Viticích u Kolína." },
    ],
    faq: [
      { question: "Jak se čaj z beginy podává?", answer: "Stačí natočit z beginy a podávat ledový, nebo ohřát na horký čaj." },
      { question: "Kolik porcí je v jedné begině?", answer: "Begina 3 l čaje nebo ovocného nápoje vystačí až na 12 porcí po 250 ml." },
      { question: "Jak dlouho vydrží po otevření?", answer: "Čaje vydrží v lednici po otevření 14 dní. Ovocné nápoje vyrábíme čerstvé až na objednávku a po otevření je spotřebujte do 5 dnů." },
      { question: "Jak připravíte limonádu?", answer: "Z bylinkového sirupu: na sklenici stačí 20 ml sirupu doplnit studenou vodou na 200 ml." },
      { question: "Dovezete nápoje po celé ČR?", answer: DELIVERY_ANSWER },
      { question: "Můžeme čaje a ovocné nápoje nejdřív ochutnat?", answer: "Vzorky ovocných nápojů 200 ml si můžete přidat k objednávce beginy 3 l, každý za 49 Kč. Vzorky čajů zatím nejdou objednat na e-shopu – napište nám přes formulář na stránce Pro kavárny a bistra nebo zavolejte a domluvíme se." },
    ],
    links: [
      { label: "Čaje – celá nabídka", href: "/kategorie/caje" },
      { label: "Ovocné nápoje – celá nabídka", href: "/kategorie/ovocne-napoje" },
      { label: "Bylinkové sirupy na limonády", href: "/kategorie/sirupy" },
      product("Bylinkový čaj Šaman", "bylinny-caj-saman"),
      product("Lipový čaj", "lipovy-caj"),
      product("Černý čaj Golden Nepal", "cerny-caj-golden-nepal"),
      product("Jasmínový zelený čaj", "jasminovy-zeleny-caj"),
      product("Červánkové nebe", "cervankove-nebe"),
      product("Dům u jezera", "dum-u-jezera"),
    ],
  },
];

export const LANDING_PATHS = LANDING_PAGES.map((page) => page.path);

export function findLandingPage(path: string): LandingPage | undefined {
  const page = LANDING_PAGES.find((candidate) => candidate.path === path);
  return page ? livePage(page) : undefined;
}

/**
 * Stránka s aktuálními cenami dopravy (palivový příplatek z MojeBegina): tabulka porcí,
 * poznámka a odpověď v Častých otázkách se dopočítají při zobrazení.
 */
export function livePage(page: LandingPage): LandingPage {
  if (!page.priceTable) return page;
  if (page.priceTable.kind === "syrup") {
    return { ...page, priceTable: { ...page.priceTable, rows: syrupDrinkRows(), note: `${syrupExampleLine()} ${syrupPriceNote()}` } };
  }
  return {
    ...page,
    priceTable: { ...page.priceTable, rows: soupPortionRows(), note: soupPriceNote() },
    faq: page.faq.map((item) => (item.question === PORTION_QUESTION ? { ...item, answer: soupPortionAnswer() } : item)),
  };
}
