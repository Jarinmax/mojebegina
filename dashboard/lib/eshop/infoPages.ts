// ESHOP 1.0 — informační stránky (O nás, O vodě, Doprava, Obchodní
// podmínky, Ochrana osobních údajů). JEDINÉ místo, kde jsou jejich texty
// a adresy; menu, patička i stránky se berou odsud.
//
// `blocks: null` = text zatím nemáme → stránka existuje, odkaz funguje
// a zobrazí se „Text připravujeme“ s kontaktem na provozovatele.
// Právní texty se NEvymýšlejí — dodává je vedení (obchodní podmínky dodány
// 3. 10. 2026, GDPR 8. 10. 2026).
import { formatKc, formatPrice } from "@/lib/format";
import { TRANSFER_DUE_DAYS } from "./bankTransfer";
import { shippingMethodsFor, type ShippingMode, type ShippingOptions } from "./shipping";
import { COLD_SHIPPING_MAX_GRAMS, COLD_SHIPPING_RULES } from "./shippingRates";
import { COLD_SHIPPING_SK_BANDS } from "./shippingRates";
import { SLOVAKIA_DELIVERY_ALLOWED, SLOVAKIA_SELF_TRANSPORT, SLOVAKIA_SELF_TRANSPORT_NOTE, slovakiaEnabledFromEnv } from "./shipping";
import { FAQ_PAGE } from "./faq";
import { OPERATOR, SLOVAKIA_ORDER_NOTE } from "./operator";
export { SLOVAKIA_ORDER_NOTE };
import { PACKAGING_PAGE_PATH } from "./packaging";
import { CURRENT_TERMS, termsPdfPath } from "./content/termsVersions";
import { WITHDRAWAL_FORM_DOWNLOAD_LABEL, WITHDRAWAL_FORM_PDF_PATH } from "./content/withdrawalForm";
import { PRIVACY_BLOCKS, PRIVACY_EFFECTIVE } from "./content/ochranaOsobnichUdaju";

/** Číslovaný bod (např. článek obchodních podmínek): text, případně řádky adresy, odrážky a pokračování. */
export type InfoPoint = { text: string; lines?: string[]; items?: string[]; after?: string };

export type InfoBlock = {
  heading?: string;
  /** kotva pro odkaz #id */
  anchor?: string;
  /** záložka stránky (InfoPage.tabs), do které blok patří */
  tab?: string;
  /** podnadpis uvnitř článku (např. „1. Vyřízení objednávky…“) */
  subheading?: string;
  paragraphs?: string[];
  /** odkaz hned za prvním odstavcem (Časté otázky – „Vybrat 3 polévky“) */
  linkAfterFirst?: { label: string; href: string };
  /** fotka za prvním odstavcem (např. O nás); čtvercová, cesta v public/ */
  /** width/height = rozměr souboru (bez nich čtverec 1200 × 1200) */
  image?: { src: string; alt: string; width?: number; height?: number };
  /** řádky adresy v rámečku (první tučně), za odstavci */
  lines?: string[];
  /** dvousloupcová tabulka (např. partnerské úrovně): [vlevo, vpravo tučně] */
  rows?: [string, string][];
  /** Ceník: záhlaví sloupců, cena zarovnaná vpravo (Doprava, Lucie 22. 11. 2026). */
  rowsHeader?: [string, string];
  items?: string[];
  /** "check" = odrážky ✔ (jako na begina.cz), jinak tečky */
  itemStyle?: "check";
  points?: InfoPoint[];
  /** odstavce za odrážkami / adresou */
  afterParagraphs?: string[];
  /** příběh (O nás): vše v jednom úzkém sloupci uprostřed, úvodní věta velká nad fotkou (Lucie 12. 12. 2026) */
  story?: boolean;
};

export type InfoPage = {
  /** Cesta e-shopu bez /eshop („/o-nas“) — odkaz přes ShopLink / eshopHref. */
  path: string;
  footerLabel: string;
  title: string;
  /** Řádek pod nadpisem, např. „Platné a účinné od …“. */
  subtitle?: string;
  /** Krátká věta v krémovém pruhu pod nadpisem (značkové stránky, Lucie 1. 12. 2026). */
  lead?: string;
  /** true = značkový vzhled: krémový pruh s patkovým nadpisem, obsah v kartách, dole tlačítka (Lucie 1. 12. 2026). */
  brand?: boolean;
  description: string;
  /** null = text připravujeme */
  blocks: InfoBlock[] | null;
  /** Upozornění, že část textu ještě chybí (stránka už ale obsah má). */
  pendingNote?: string;
  /** Soubor ke stažení pod nadpisem (cesta e-shopu bez /eshop). */
  download?: { path: string; label: string };
  /** Další soubor ke stažení (např. samostatný formulář pro odstoupení). */
  secondaryDownload?: { path: string; label: string };
  /** true = bez řádku „Provozovatel: …“ pod obsahem (údaje jsou v patičce) */
  hideOperatorLine?: boolean;
  /** Záložky pod nadpisem (Doprava: Česká republika / Slovensko, Lucie 22. 11. 2026); bloky s `tab`. */
  tabs?: { id: string; label: string }[];
};

export { OPERATOR };

// Texty z begina.cz (doslova) pro úvodní stránku e-shopu.
export const whyBegina = [
  "pečlivý výběr kvalitních surovin",
  "promyšlené kombinace chutí",
  "důraz na vyváženost receptur",
  "poctivá česká výroba",
];

export const filteredWater = [
  "je základem každé naší receptury",
  "nechává vyniknout přirozenou chuť surovin",
  "pomáhá zachovat čistý a vyvážený chuťový profil",
];

// Text stránky O nás – osobní příběh (Lucie 12. 12. 2026). Bez roku 2020 a bez
// tvrzení o původu slova begina (ochranná známka). Slogan bez tečky.
const aboutPage: InfoPage = {
  path: "/o-nas",
  footerLabel: "O nás",
  title: "O nás",
  lead: "Kdo za Beginou stojí",
  brand: true,
  description: "Za Beginou stojí Jarin a Lucie. Polévky a nápoje vaříme sami ve Viticích u Kolína podle Jarinových receptur.",
  hideOperatorLine: true,
  blocks: [
    {
      // skutečná fotka majitelů (Český Krumlov), novou dodala Lucie 18. 11. 2026, oříznutá na čtverec
      image: { src: "/eshop/o-nas/jarin-a-lucie-v2.jpg", alt: "Jarin a Lucie" },
      story: true,
      paragraphs: [
        "Jsme Jarin a Lucie a Beginu děláme spolu.",
        "Všechno začalo polévkami, které Jarin vařil podle vlastních receptur. Později jsme se potkali a v roce 2023 spolu otevřeli v Českém Krumlově Simon Gallery s Jarinovými obrazy, kde si hosté dávali naše ledové čaje.",
        "Receptury dodnes vznikají v Jarinově kuchyni a vaříme je sami ve Viticích u Kolína, kde máme i Zahradní Bistro Begina.",
        "Na čem si zakládáme:",
      ],
      items: [
        "vodu si sami filtrujeme",
        "sladíme jen třtinovým cukrem",
        "konzervanty nepřidáváme",
        "polévky jsou krémové, bez kousků",
        "do polévek dáváme jen olivový a dýňový olej",
      ],
      afterParagraphs: [
        "Kavárnám a bistrům vozíme polévky a nápoje chlazeně po celé České republice ve 3l balení s kohoutkem. Natočíte, kolik potřebujete, zbytek počká v lednici. Minimální objednávku nemáme.",
        "Begina. Když rozhoduje chuť",
      ],
    },
  ],
};

// Text stránky O vodě (dodaný 9. 11. 2026, nahrazuje text ze starého webu).
const waterPage: InfoPage = {
  path: "/o-vode",
  footerLabel: "O vodě",
  title: "Čistá filtrovaná voda",
  lead: "Proč vaříme z vody, kterou si sami filtrujeme",
  brand: true,
  description: "Proč Begina vaří z čisté filtrované vody: aby chutnaly suroviny, ne voda.",
  hideOperatorLine: true,
  blocks: [
    {
      image: { src: "/eshop/caje/lipovy-caj-kremova-v1.jpg", alt: "Lipový čaj Begina ledový i horký", width: 1024, height: 1024 },
      paragraphs: [
        // Znění od 14. 11. 2026 (Lucie): o chuti, bez technologie filtrace a bez zdravotních tvrzení.
        "Vodu si pro Beginu filtrujeme sami. Z vodovodu má každá voda trochu jinou chuť a vůni, a to je v polévce nebo v čaji znát. Po filtraci je čistá a chuťově neutrální.",
        "Díky tomu chutná dýňová po dýni, lipový čaj po lípě a zázvor po zázvoru, pokaždé stejně. Proto je čistá filtrovaná voda v každé naší receptuře.",
      ],
    },
  ],
};

// Stránka O balení (text dodaný 9. 11. 2026). Třílitrové balení s kohoutkem
// se jmenuje Begina (nikoli „bagina“).
const packagingPage: InfoPage = {
  path: PACKAGING_PAGE_PATH,
  footerLabel: "O balení",
  title: "O balení",
  lead: "Begina – 3l balení s kohoutkem",
  brand: true,
  description: "Třílitrové balení Begina s kohoutkem a menší balení 500 ml.",
  hideOperatorLine: true,
  blocks: [
    {
      paragraphs: [
        "Našemu třílitrovému balení s kohoutkem říkáme begina. Polévku, sirup nebo nápoj si z něj snadno natočíte podle potřeby a zbytek necháte na příště.",
      ],
    },
    {
      heading: "Snadné dávkování",
      paragraphs: [
        "Kohoutek umožňuje pohodlné dávkování po porcích. Balení se při čepování postupně stahuje a omezuje kontakt obsahu se vzduchem. Tím pomáhá chránit chuť i kvalitu výrobku během jeho postupné spotřeby.",
      ],
    },
    {
      heading: "Třílitrové balení",
      paragraphs: [
        "Polévky a ostatní nápoje dodáváme bez vnější krabice. Třílitrové sirupy dodáváme v kartonové krabici s otvorem pro kohoutek. Ostatní balení 3 l vám do krabice zabalíme na přání — v košíku u polévky zaškrtněte „Zabalit do kartonové krabice“ (19 Kč za krabici).",
      ],
    },
    {
      heading: "Menší balení",
      paragraphs: [
        "Sirupy nabízíme také v menším balení 500 ml ve stříbrném sáčku se šroubovacím uzávěrem.",
        "Dostupné velikosti najdete vždy u konkrétního produktu.",
      ],
    },
    {
      heading: "Skladování a spotřeba",
      paragraphs: [
        "Podmínky skladování a dobu spotřeby před otevřením i po otevření najdete u konkrétního výrobku a na jeho obalu.",
      ],
    },
  ],
};

const kgText = (kg: number) => kg.toLocaleString("cs-CZ");

/** Lhůta doručení podle platných obchodních podmínek (text Lucie / ChatGPT 22. 11. 2026). */
export const DELIVERY_TIME_NOTE =
  "Objednávky obvykle odesíláme během pár pracovních dnů. Nejpozději je odešleme do 5 pracovních dnů od připsání platby. Jiný termín může být uveden u výrobku nebo při objednávce, případně se na něm domluvíme.";
/** Kdo vozí chlazené zásilky (Lucie 22. 11. 2026). */
export const CHILLED_CARRIER_NOTE = "Před doručením chlazené zásilky se Vám ozve přímo dopravce.";

/** Stránka Doprava a platba — ze stejných dat, ze kterých počítá pokladna (shipping.ts, shippingRates.ts). */
export function shippingPageFor(mode: ShippingMode, options: ShippingOptions = {}): InfoPage {
  const methods = shippingMethodsFor(mode, options);
  const byWeight = mode === "weight";
  return {
    path: "/doprava",
    footerLabel: "Doprava",
    title: "Doprava a platba",
    lead: "Chlazeně po celé ČR, osobní odběr ve Viticích u Kolína, platba převodem nebo kartou",
    brand: true,
    description: "Způsoby doručení a platby v e-shopu Begina.",
    // Lucie 22. 11. 2026: Česká republika a Slovensko jako záložky — každý vidí jen svoje.
    ...(byWeight && slovakiaEnabledFromEnv()
      ? { tabs: [{ id: "ceska-republika", label: "Česká republika" }, { id: "slovensko", label: "Slovensko" }] }
      : {}),
    blocks: [
      // 22. 11. 2026 (Lucie): zvlášť Česká republika a Slovensko, ceníky jako tabulky.
      {
        heading: "Doručení po České republice",
        anchor: "ceska-republika",
        tab: "ceska-republika",
        items: methods.map((method) =>
          method.id === "zasilkovna"
            ? `${method.label} — ${method.description}`
            : byWeight && method.id === "rozvoz"
            ? `${method.label} — ${method.description}`
            : `${method.label} — ${method.priceKc === 0 ? "zdarma" : formatPrice(method.priceKc)}. ${method.description}`
        ),
      },
      ...(byWeight
        ? [
            {
              tab: "ceska-republika",
              subheading: "Ceník chlazené přepravy po České republice",
              paragraphs: ["Cena podle celkové hmotnosti objednávky. Ceny jsou konečné, nejsme plátci DPH."],
              rowsHeader: ["Hmotnost objednávky", "Cena dopravy"] as [string, string],
              rows: COLD_SHIPPING_RULES.map(
                (rule) => [rule.label ?? `${kgText(rule.fromKg)}–${kgText(rule.toKg)} kg`, formatKc(rule.priceKc)] as [string, string]
              ),
              afterParagraphs: [
                // 22. 11. 2026 (Lucie, návrh ChatGPT): lhůta z obchodních podmínek místo „doplníme“ + kdo doručuje
                CHILLED_CARRIER_NOTE,
                DELIVERY_TIME_NOTE,
                `Objednávky nad ${kgText(COLD_SHIPPING_MAX_GRAMS / 1000)} kg a objednávky s položkou bez uvedené hmotnosti nejde chlazenou přepravou objednat automaticky — dopravu domluvíme individuálně: ${OPERATOR.email}, ${OPERATOR.phone}.`,
                ...(slovakiaEnabledFromEnv() ? [] : [`Doručujeme jen v České republice. ${SLOVAKIA_ORDER_NOTE}`]),
              ],
            },
          ]
        : []),
      // Lucie 22. 11. 2026: platba převodem/kartou platí pro ČR — patří k oddílu ČR.
      {
        tab: "ceska-republika",
        subheading: "Platba",
        items: [
          `Bankovní převod předem — po objednávce vám pošleme platební údaje a QR kód pro QR Platbu. Splatnost je ${TRANSFER_DUE_DAYS} dní, objednávku vyřídíme po připsání platby.`,
          "Kartou online — platební karta, Apple Pay nebo Google Pay, zabezpečeně přes Stripe.",
        ],
      },
      // Slovensko (texty odsouhlasila Lucie 16. 11. 2026) — jen se zapnutým ESHOP_SLOVAKIA.
      ...(byWeight && slovakiaEnabledFromEnv()
        ? [
          {
            heading: "Doručení na Slovensko",
            anchor: "slovensko",
            tab: "slovensko",
            paragraphs: [
              ...(SLOVAKIA_SELF_TRANSPORT && !SLOVAKIA_DELIVERY_ALLOWED
                ? [
                    "Polévky, bylinkové sirupy, čaje a ovocné nápoje prodáváme i zákazníkům ze Slovenska. Alkoholické nápoje na Slovensko neprodáváme.",
                    SLOVAKIA_SELF_TRANSPORT_NOTE,
                    "Pro představu ceník chlazené přepravy CoolBalík na Slovensko (platíte přímo dopravci):",
                  ]
                : [
                    "Na Slovensko doručujeme chlazenou přepravou polévky, bylinkové sirupy, čaje a ovocné nápoje. Alkoholické nápoje na Slovensko nezasíláme.",
                    "Cena se řídí celkovou hmotností objednávky podle ceníku pro Slovensko a zobrazí se v pokladně po zadání slovenské adresy:",
                  ]),
            ],
            rowsHeader: ["Hmotnost zásilky", "Cena dopravy"] as [string, string],
            rows: COLD_SHIPPING_SK_BANDS.filter((band, index, all) => index === all.length - 1 || all[index + 1].priceKc !== band.priceKc).map(
              (band) => [`do ${kgText(band.toKg)} kg`, formatKc(band.priceKc)] as [string, string]
            ),
            afterParagraphs: [
              "Platba za zboží: zákazníci ze Slovenska platí v e-shopu jen kartou online (platební karta, Apple Pay nebo Google Pay). Bankovní převod pro Slovensko nenabízíme.",
              "Zásilkovna doručuje jen v České republice. Osobní odběr je možný v naší provozovně (Zahradní bistro Begina, Vitice 119, 281 06 Vitice (areál Zahradnictví Jandl, okres Kolín)) i pro zákazníky ze Slovenska.",
            ],
          },
          ]
        : []),
    ],
    pendingNote: byWeight ? undefined : "Ceník chlazené přepravy podle objemu objednávky, rozvozové dny a oblasti doplníme.",
  };
}

const shippingPage: InfoPage = shippingPageFor("flat");

// Text dodaný vedením 3. 10. 2026: lib/eshop/content/obchodniPodminky.ts.
const termsPage: InfoPage = {
  path: "/obchodni-podminky",
  footerLabel: "Obchodní podmínky",
  title: "Obchodní podmínky e-shopu Begina.cz",
  subtitle: `Platné a účinné od ${CURRENT_TERMS.effectiveLabel}`,
  description: "Obchodní podmínky e-shopu Begina.cz.",
  // Platné znění (lib/eshop/content/termsVersions.ts); starší znění zůstávají ke stažení.
  blocks: CURRENT_TERMS.blocks,
  download: {
    path: termsPdfPath(CURRENT_TERMS),
    label: CURRENT_TERMS.withWithdrawalForm
      ? "Stáhnout obchodní podmínky včetně formuláře pro odstoupení (PDF)"
      : "Stáhnout obchodní podmínky (PDF)",
  },
  // Samostatný formulář k tisku — jen u znění, které ho má (od 3. vydání).
  ...(CURRENT_TERMS.edition >= 3
    ? { secondaryDownload: { path: WITHDRAWAL_FORM_PDF_PATH, label: WITHDRAWAL_FORM_DOWNLOAD_LABEL } }
    : {}),
};

const privacyPage: InfoPage = {
  path: "/ochrana-osobnich-udaju",
  footerLabel: "GDPR",
  title: "Ochrana osobních údajů (GDPR)",
  subtitle: `Platné a účinné od ${PRIVACY_EFFECTIVE}`,
  description: "Zásady zpracování osobních údajů v e-shopu Begina.",
  // Text dodaný vedením 8. 10. 2026: lib/eshop/content/ochranaOsobnichUdaju.ts.
  blocks: PRIVACY_BLOCKS,
};

// Partnerský program — znění ze starého e-shopu (dokument „Begina_partnerský
// program“, Lucie 31. 10. 2026; vráceno na web 14. 11. 2026). Úrovně jsou
// stejné jako v mock/partnerProgram.ts (podle nich počítá kupón typu partner).
export const PARTNER_PROGRAM_PATH = "/partnersky-program";
const partnerPage: InfoPage = {
  path: PARTNER_PROGRAM_PATH,
  footerLabel: "Partnerský program",
  title: "Partnerský program",
  subtitle: "Budujeme stabilní partnerství",
  description: "Partnerský program Begina: slevy 3–7 % podle objemu nákupu v předchozím kalendářním měsíci.",
  hideOperatorLine: true,
  blocks: [
    {
      itemStyle: "check",
      items: ["výhodné ceny dle objemu nákupu", "motivace k růstu a vyšším odběrům", "marketingová i prodejní podpora"],
    },
    {
      heading: "Partnerské úrovně",
      rows: [
        ["do 5 000 Kč", "standardní cena"],
        ["nad 5 000 do 8 000 Kč", "sleva 3 %"],
        ["nad 8 000 do 12 000 Kč", "sleva 5 %"],
        ["nad 12 000 do 20 000 Kč", "sleva 7 %"],
        ["nad 20 000 Kč", "individuální dohoda"],
      ],
    },
    {
      heading: "Podmínky programu",
      items: [
        "vyhodnocení probíhá podle součtu objednávek za kalendářní měsíc",
        "do vyhodnocení se započítávají pouze objednávky uhrazené v daném kalendářním měsíci",
        "započítává se pouze hodnota zboží bez ceny dopravy a dalších poplatků",
        "do programu se započítávají pouze objednávky vytvořené přes e-shop s dopravou hrazenou zákazníkem nebo s osobním odběrem; partnerskou slevu lze uplatnit pouze na tyto objednávky",
        "sleva platí v následujícím kalendářním měsíci pro objednávky splňující podmínky programu",
      ],
    },
    // Osobní odběr tu není (Lucie 14. 11. 2026): provozovna je hned pod stránkou v patičce.
    {
      heading: "Doprava",
      paragraphs: ["Chlazená doprava dle aktuálního ceníku e-shopu."],
      afterParagraphs: ["Nejsme plátci DPH. Uvedené ceny jsou konečné."],
    },
  ],
};

export const INFO_PAGES = {
  about: aboutPage,
  water: waterPage,
  packaging: packagingPage,
  partner: partnerPage,
  shipping: shippingPage,
  terms: termsPage,
  privacy: privacyPage,
} as const;

/** Pořadí odkazů v patičce. */
// Časté otázky (Lucie 20. 11. 2026) za Dopravou.
export const FOOTER_LINKS: InfoPage[] = [aboutPage, partnerPage, shippingPage, FAQ_PAGE, termsPage, privacyPage];
