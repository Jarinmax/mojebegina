// Stránka „Časté otázky“ (begina.cz/caste-otazky) — zadání Lucie 20. 11. 2026:
// zákaznice nás našla přes ChatGPT, chceme to posílit. Otázky tak, jak se lidé
// ptají vyhledávačů a AI; odpovědi JEN z údajů, které už na webu jsou
// (cafePage.ts, homeContent.ts, stránka Doprava, katalog: polévky 3 l za 379 Kč,
// 12 porcí, po otevření 14 dní). Žádná zdravotní tvrzení, vykání.
// Ze stejných dat se skládá i FAQPage JSON-LD (seo.ts → faqJsonLd).
import { CAFE_PATH } from "./cafePage";
import type { InfoPage } from "./infoPages";
// Slovensko jen když je doručení zapnuté (od 18. 11. 2026 vypnuté kvůli povinnostem k obalům).
import { SLOVAKIA_DELIVERY_ALLOWED, SLOVAKIA_SELF_TRANSPORT } from "./shipping";
import { soupPortionRows, syrupModelLine } from "./portionPrices";
import { HOME_VENUES } from "./homeContent";

export const FAQ_PATH = "/caste-otazky";

export type FaqGroup = "Objednávka a platba" | "Doprava" | "Polévky a nápoje" | "Ochutnávka" | "Pro kavárny a bistra";
/** Pořadí skupin na stránce (rozklikávací seznam, Lucie 1. 12. 2026). */
export const FAQ_GROUPS: FaqGroup[] = ["Objednávka a platba", "Doprava", "Polévky a nápoje", "Ochutnávka", "Pro kavárny a bistra"];

export type FaqItem = {
  question: string;
  /** Odstavce oddělené prázdným řádkem (\n\n); v JSON-LD se spojí mezerou. */
  answer: string;
  group?: FaqGroup;
  /** úvodní věta s odkazem (ochutnávka polévek, 24. 11. 2026); answer = lead + rest kvůli JSON-LD */
  lead?: string;
  rest?: string;
  link?: { label: string; href: string };
};

const venuesLine = () =>
  HOME_VENUES.map((v) => (v.city ? `${v.name} (${v.city})` : v.name)).join(", ");

export const FAQ_ITEMS: FaqItem[] = [
  // 22. 11. 2026 (Lucie): první dvě otázky přesně v tomto znění; dopravce se nejmenuje (Jarin)
  {
    group: "Objednávka a platba",
    question: "Kde si můžeme objednat hotové polévky a nápoje do kavárny?",
    answer:
      "Přímo na e-shopu Begina. Polévky dodáváme ve 3l balení s kohoutkem. Natočíte si porci a ohřejete ji. Z nápojů se vodou ředí pouze sirupy. Čaje, ovocné nápoje i alkoholické koktejly můžete rovnou podávat – svařáky jen ohřejete.",
  },
  {
    group: "Objednávka a platba",
    question: "Můžu si objednat i domů?",
    answer:
      "Ano. Objednat si můžete i domů. Polévky posíláme chlazeně po celé ČR. Před doručením se Vám ozve dopravce.",
  },
  {
    group: "Objednávka a platba",
    question: "Jak můžu zaplatit?",
    answer:
      "Bankovním převodem předem – po objednávce Vám pošleme platební údaje a QR kód, splatnost je 5 dní a objednávku vyřídíme po připsání platby. Nebo kartou online: platební karta, Apple Pay nebo Google Pay.",
  },
  {
    group: "Doprava",
    question: "Jak posíláte objednávky po České republice?",
    answer:
      `Chlazené objednávky posíláme po celé ČR chlazenou přepravou. Objednávky obvykle odesíláme během pár pracovních dnů. Nejpozději je odešleme do 5 pracovních dnů od připsání platby. Před doručením se Vám ozve přímo dopravce. Cena přepravy závisí na hmotnosti zásilky.${SLOVAKIA_DELIVERY_ALLOWED ? " Doručujeme i na Slovensko (kromě alkoholických nápojů)." : ""} Vybrané sirupy v kapsičkách, ochutnávkový set sirupů i jednu beginu sirupu 3 l za 89 Kč posíláme také Zásilkovnou. Objednávku si můžete po domluvě zdarma vyzvednout i v našem bistru ve Viticích u Kolína.`,
  },
  ...(!SLOVAKIA_DELIVERY_ALLOWED && SLOVAKIA_SELF_TRANSPORT
    ? [
        {
          group: "Doprava" as FaqGroup,
          question: "Prodáváte i na Slovensko?",
          answer:
            "Polévky, bylinkové sirupy, čaje a ovocné nápoje prodáváme i zákazníkům ze Slovenska, alkoholické nápoje ne. Doprava není v ceně: chlazenou přepravu CoolBalík si objednáte a zaplatíte sami. Až bude objednávka připravená, pošleme Vám e-mail s hmotností zásilky a předání zásilky CoolBalíku zajistíme my. Zákazníci ze Slovenska platí v e-shopu jen kartou online.",
        },
      ]
    : []),
  {
    group: "Doprava",
    question: "Dodáváte beginy v krabici?",
    answer:
      "Polévky a ostatní nápoje dodáváme bez vnější krabice. Třílitrové sirupy dodáváme vždy v kartonové krabici s otvorem pro kohoutek. Ostatní balení 3 l Vám do krabice zabalíme na přání – v košíku zaškrtněte „Zabalit do kartonové krabice“ (19 Kč za krabici).",
  },
  {
    group: "Polévky a nápoje",
    question: "Jak dlouho vydrží polévka po otevření?",
    answer:
      "Polévku skladujte v lednici do 4 °C před otevřením i po něm. Beginu 3 l s kohoutkem spotřebujte po otevření do 14 dnů. Malý sáček (ochutnávka 450 ml, vzorek 200 ml) spotřebujte po otevření do 5 dnů. Vždy rozhoduje datum „Spotřebujte do“ na obalu – otevřením nezačíná nová lhůta, která by ho přesáhla.",
  },
  {
    group: "Polévky a nápoje",
    question: "Jak dlouho vydrží sirupy, čaje a ovocné nápoje po otevření?",
    answer:
      "Po otevření uchovávejte v lednici: bylinkové sirupy vydrží 3 měsíce, čaje 14 dní a ovocné nápoje 5 dní. Vždy rozhoduje datum „Spotřebujte do“ na obalu.",
  },
  {
    group: "Polévky a nápoje",
    question: "Jsou vaše polévky veganské?",
    answer:
      "Ano. Polévky a nealkoholické nápoje jsou 100% rostlinné, vhodné pro vegany i vegetariány. Vyrábíme je z čisté filtrované vody.",
  },
  {
    group: "Polévky a nápoje",
    question: "Jak se polévka z beginy připravuje?",
    answer: "Beginu máte v lednici a natočíte z ní kohoutkem jen tolik, kolik právě potřebujete. Polévku ohřejete, sirup naředíte vodou. Zbytek počká v lednici.",
  },
  {
    group: "Polévky a nápoje",
    question: "Kolik stojí porce polévky?",
    get answer() {
      const five = soupPortionRows([5])[0];
      return `Polévka v begině 3 l stojí 379 Kč a vystačí až na 12 porcí po 250 ml – bez dopravy vychází porce na 31,58 Kč. I s chlazenou dopravou vyjde porce od ${Math.round(five.perPortionKc)} Kč (při objednávce ${five.order.replace(/ /g, "\u00a0")}). Nápoj ze sirupu: ${syrupModelLine(true)}`;
    },
  },
  {
    group: "Ochutnávka",
    question: "Jak ochutnat polévky a sirupy?",
    answer:
      "K první třílitrové begině Vám přibalíme 2 vzorky polévek a 2 vzorky sirupů zdarma. Platí k jakékoli begině 3 l kromě čajů, pro kavárny, bistra i domácnosti. Dárek získáte jednou, i když v první objednávce koupíte víc begin. K begině si můžete přidat i další vzorky za 49 Kč za kus: polévky, sirupy, koktejly (jen pro osoby starší 18 let) a ovocné nápoje.\n\nChcete ochutnat jen sirupy? Vyberte si 5 příchutí v Ochutnávkovém setu sirupů 5 × 100 ml.",
  },
  {
    group: "Ochutnávka",
    question: "Kde můžu Beginu ochutnat?",
    get answer() {
      return `V Zahradním bistru Begina – Vitice 119, 281 06 Vitice (areál Zahradnictví Jandl, okres Kolín). Beginu nalévají také tyto podniky: ${venuesLine()}.`;
    },
  },
  {
    group: "Pro kavárny a bistra",
    question: "Mají kavárny a bistra zvláštní ceník?",
    answer: "Ceny jsou stejné jako na e-shopu. Při pravidelném odběru získáte slevu 3 až 7 % v partnerském programu.",
  },
  {
    group: "Pro kavárny a bistra",
    question: "Můžu polévku prodávat s sebou v kelímku?",
    answer:
      "Ano. Porci 250–300 ml natočíte z beginy, ohřejete a nalijete do papírového kelímku 350 ml s víčkem. Kelímky si objednáte u svého dodavatele obalů. Celý postup najdete na stránce Polévka s sebou (begina.cz/polevka-s-sebou).",
  },
];

export const FAQ_PAGE: InfoPage = {
  path: FAQ_PATH,
  footerLabel: "Časté otázky",
  title: "Časté otázky",
  lead: "Objednávka, doprava, trvanlivost a ochutnávka na jednom místě",
  brand: true,
  description: "Hotové polévky a nápoje pro kavárny a bistra i domů: doprava po celé ČR, trvanlivost, cena porce, ochutnávka do provozu.",
  blocks: faqBlocks(FAQ_ITEMS),
  hideOperatorLine: true,
};

/** Bloky stránky; otázka s úvodní větou dostane odkaz hned za ní. */
export function faqBlocks(items: readonly FaqItem[]): InfoPage["blocks"] {
  return items.map((item) =>
    item.lead && item.link
      ? { heading: item.question, paragraphs: [item.lead, ...(item.rest ? [item.rest] : [])], linkAfterFirst: item.link }
      : { heading: item.question, paragraphs: item.answer.split("\n\n") }
  );
}

export const FAQ_CTA = { text: "Vyzkoušet Beginu v provozu", href: CAFE_PATH } as const;
