// Stránka „Pro kavárny a bistra“ (begina.cz/pro-kavarny) — zadání Lucie
// 18. 11. 2026: hlavní zákazníci Beginy jsou kavárny a bistra. Texty a
// kontrola formuláře „Chci ochutnávku do provozu“ (čisté funkce, testy
// lib/eshop/__tests__/cafePage.test.ts).
//
// Pravidla: vykání, žádná zdravotní tvrzení, žádné velkoobchodní ceny
// (ceny porcí jsou z běžného e-shopu), alkoholické nápoje se nepropagují jako rostlinné.
// Trvanlivost po otevření podle e-shopu: polévky a čaje 14 dní, sirupy
// 3 měsíce (ovocné nápoje 5 dní — proto se u nich výdrž neuvádí).

import { syrupModelLine } from "./portionPrices";
export const CAFE_PATH = "/pro-kavarny";
// Od 20. 11. 2026 (Lucie) plný název a první, zvýrazněná položka menu.
export const CAFE_MENU_LABEL = "Pro kavárny a bistra";
export const CAFE_TITLE = "Polévky a nápoje pro kavárny a bistra";
// „nic nevyhodíte“ pryč (Lucie 18. 11. 2026): obal se vyhazuje, myšleno bylo jen jídlo
// „kolik prodáte“ → „objednanou porci“ (Lucie 18. 11. 2026, večer)
export const CAFE_SUBTITLE = "Z kohoutku natočíte vždy jen objednanou porci. Polévky a čaje po otevření vydrží v lednici 14 dní, sirupy 3 měsíce.";
export const CAFE_DESCRIPTION = "Hotové polévky a nápoje pro kavárny a bistra posíláme chlazeně po celé ČR. Ohřát a podávat, bez odpadu. K první begině 4 vzorky zdarma.";

/** Jasná věta „co děláme“ pro lidi i vyhledávače a AI (Lucie 20. 11. 2026) — Pro kavárny a bistra i úvod. */
export const CAFE_DELIVERY_LINE = "Kavárnám a bistrům posíláme hotové polévky a nápoje po celé ČR chlazenou přepravou.";

/** Řádek pod tlačítkem Do košíku na stránce produktu (Lucie 20. 11. 2026). */
// 22. 11. 2026: odkaz vede rovnou na výběr první beginy se 4 vzorky (/pro-kavarny#ochutnavka)
// 2. 12. 2026 (Lucie): vzorky se vybírají přímo v košíku — odkaz vede tam
export const CAFE_PRODUCT_LINE = { text: "🎁 K první třílitrové begině čtyři vzorky zdarma (2 polévky a 2 sirupy) – vyberete si je v košíku.", link: "Do košíku" } as const;

export type CafeIcon = "recycle" | "timer" | "calculator" | "leaf" | "droplets" | "truck";

export const CAFE_BENEFITS: { icon: CafeIcon; title: string; text: string }[] = [
  { icon: "recycle", title: "Žádné zbytky", text: "Natočíte vždy jen objednanou porci, zbytek počká v lednici. Polévky a čaje po otevření vydrží v lednici 14 dní, sirupy 3 měsíce." },
  { icon: "timer", title: "Bez práce", text: "Polévku stačí ohřát, sirup naředit vodou a čaj nebo ovocný nápoj rovnou podávat." },
  { icon: "calculator", title: "Spočítané porce", get text() { return `Porce polévky 250 ml od 36 Kč včetně chlazené dopravy (při 5 beginách bez krabice). Nápoj ze sirupu: ${syrupModelLine(true)}`; } },
  { icon: "leaf", title: "100% rostlinné", text: "Polévky a nealkoholické nápoje jsou vhodné pro vegany i vegetariány." },
  { icon: "droplets", title: "Z čisté filtrované vody", text: "Vše vaříme z čisté filtrované vody. Sirupy, čaje i ovocné nápoje jsou bez konzervantů." },
  { icon: "truck", title: "Doprava po celé ČR", text: "Chlazená přeprava až k vám, nebo osobní odběr ve Viticích u Kolína." },
];

/** Kategorie, které provozům dodáváme — včetně alkoholických koktejlů (Lucie 18. 11. 2026); jen se nepropagují jako rostlinné. */
export const CAFE_CATEGORY_SLUGS = ["polevky", "sirupy", "caje", "ovocne-napoje", "koktejly", "zmrzliny"] as const;

/** Povinná poznámka u alkoholu a štítek kategorie, která je na e-shopu zatím prázdná (bez odkazu). */
export const CAFE_ALCOHOL_NOTE = "18+";
export const CAFE_ALCOHOL_SLUG = "koktejly";
export const CAFE_COMING_SOON = "Připravujeme";

export const CAFE_STEPS = [
  { title: "1 begina + 4 vzorky zdarma", text: "Objednáte si první beginu a my přibalíme 2 vzorky polévek po 200 ml a 2 vzorky sirupů po 100 ml zdarma. Pošleme chlazenou přepravou, nebo si objednávku vyzvednete ve Viticích u Kolína." },
  // Objednávky jdou přes e-shop a chlazenou přepravu, žádné „závozy“ (Lucie 18. 11. 2026)
  { title: "Objednávka na e-shopu", text: "Polévky a nápoje, které Vám chutnaly, si objednáte přímo na e-shopu." },
  { title: "Sleva za pravidelné objednávky", text: "Čím víc objednáte, tím větší slevu dostanete v partnerském programu (3 až 7 %)." },
] as const;

/**
 * „Jak objednává kavárna“ (Lucie 29. 11. 2026, audit TOP 5, bod 3): na jednom
 * místě faktura na IČO, platba, doprava a opakované objednávky. Fakta podle
 * pokladny, stránky Doprava a fakturace (faktura odchází při odeslání).
 */
export const CAFE_HOW_TO_ORDER = {
  title: "Jak objednává kavárna",
  points: [
    { title: "Bez registrace a bez minimální objednávky", text: "Objednáte přímo na e-shopu, stačí jedna begina." },
    { title: "Faktura na firmu", text: "V pokladně zaškrtněte „Nakupuji na firmu“ a napište IČO – název a sídlo doplníme z ARES. Fakturu Vám pošleme e-mailem, jakmile objednávku odešleme. Nejsme plátci DPH, ceny jsou konečné." },
    { title: "Platba", text: "Převodem předem (QR kód, splatnost 5 dní) nebo kartou, Apple Pay či Google Pay. Stálým kavárnám po domluvě i platba na fakturu." },
    { title: "Doprava", text: "Chlazeně po celé ČR od 267 Kč – pod 15 kg (5 begin polévky bez krabice) za stejnou cenu. Osobní odběr ve Viticích u Kolína zdarma po domluvě. Objednávky obvykle odesíláme během pár pracovních dnů. Nejpozději je odešleme do 5 pracovních dnů od připsání platby." },
    { title: "Další objednávky na pár kliků", text: "E-shop si zapamatuje Vaše údaje a u každé objednávky najdete tlačítko „Objednat znovu stejné“. Za pravidelné nákupy sleva 3 až 7 % v partnerském programu." },
  ],
  contact: "Raději po telefonu? Zavolejte",
} as const;

export const CAFE_FORM_HEADING = "Domluvíme dodávky do Vaší kavárny";
export const CAFE_FORM_DONE = "Děkujeme, ozveme se vám do 2 pracovních dnů.";
// Zvláštní ceník pro provozy neexistuje (Lucie 18. 11. 2026): ceny jako na e-shopu + partnerský program.
export const CAFE_PRICE_NOTE = { before: "Ceny jsou stejné jako na e-shopu. Při pravidelném odběru získáte slevu 3 až 7 % v ", link: "partnerském programu", href: "/partnersky-program", after: "." } as const;

export type CafeInquiryRaw = { venue: string; name: string; phone: string; email: string; city: string; note: string };
export type CafeInquiry = { venue: string; name: string; phone: string; email: string | null; city: string | null; note: string | null };
export type CafeField = keyof CafeInquiryRaw;

const clean = (value: string) => value.replace(/\s+/g, " ").trim();

/** Telefon: číslice, mezery, +, pomlčky; aspoň 9 číslic. Vrací zapsaný tvar bez nadbytečných mezer. */
export function normalizeCafePhone(raw: string): string | null {
  const value = clean(raw);
  if (!/^\+?[0-9 ()/-]{9,24}$/.test(value)) return null;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 9 && digits.length <= 15 ? value : null;
}

export function validateCafeInquiry(raw: CafeInquiryRaw): { ok: true; value: CafeInquiry } | { ok: false; error: string; field: CafeField } {
  const venue = clean(raw.venue);
  if (venue.length < 2) return { ok: false, field: "venue", error: "Vyplňte prosím název podniku." };
  if (venue.length > 120) return { ok: false, field: "venue", error: "Název podniku může mít nejvýše 120 znaků." };
  const name = clean(raw.name);
  if (name.length < 2) return { ok: false, field: "name", error: "Vyplňte prosím své jméno." };
  if (name.length > 120) return { ok: false, field: "name", error: "Jméno může mít nejvýše 120 znaků." };
  const phone = normalizeCafePhone(raw.phone);
  if (!phone) return { ok: false, field: "phone", error: "Zadejte prosím telefon, na který vám můžeme zavolat." };
  // e-mail nepovinný (dokument ChatGPT, Lucie 22. 11. 2026): kdo chce jen zavolat, napíše telefon
  const email = clean(raw.email).toLowerCase();
  if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))) return { ok: false, field: "email", error: "Zadejte prosím platný e-mail, nebo pole nechte prázdné." };
  const city = clean(raw.city);
  if (city.length > 120) return { ok: false, field: "city", error: "Město může mít nejvýše 120 znaků." };
  const note = raw.note.replace(/\r\n/g, "\n").trim();
  if (note.length > 1000) return { ok: false, field: "note", error: "Poznámka může mít nejvýše 1000 znaků." };
  return { ok: true, value: { venue, name, phone, email: email || null, city: city || null, note: note || null } };
}

/** Porovnávací tvar telefonu: posledních 9 číslic (bez předvolby) — stejné pravidlo jako u leadů z Mety. */
export function phoneMatchKey(raw: string | null): string | null {
  const digits = (raw ?? "").replace(/\D/g, "");
  return digits.length >= 9 ? digits.slice(-9) : null;
}

export function emailMatchKey(raw: string | null): string | null {
  const t = (raw ?? "").trim().toLowerCase();
  return t.includes("@") ? t : null;
}

/** Kde byl formulář vyplněn: stránka Pro kavárny a bistra, nebo úvodní stránka (Lucie 20. 11. 2026). */
export type CafeFormPlace = "kavarny" | "uvod";
export const CAFE_FORM_PLACES: Record<CafeFormPlace, { leadSource: string; pageLabel: string }> = {
  kavarny: { leadSource: "web_kavarny", pageLabel: "begina.cz/pro-kavarny" },
  uvod: { leadSource: "web_uvod", pageLabel: "úvodní stránce begina.cz" },
};
export function cafeFormPlace(raw: string | null | undefined): CafeFormPlace {
  return raw === "uvod" ? "uvod" : "kavarny";
}

/** Text do historie kontaktu v CRM. */
export function describeCafeInquiry(inquiry: CafeInquiry, submittedLabel: string, place: CafeFormPlace = "kavarny"): string {
  return [
    `Formulář „Chci ochutnávku do provozu“ na ${CAFE_FORM_PLACES[place].pageLabel} vyplněn ${submittedLabel}.`,
    `Provoz: ${inquiry.venue}`,
    `Jméno: ${inquiry.name}`,
    `Telefon: ${inquiry.phone}`,
    `E-mail: ${inquiry.email ?? "neuveden"}`,
    inquiry.city ? `Město: ${inquiry.city}` : null,
    inquiry.note ? `Poznámka: ${inquiry.note}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Neplátce DPH (Lucie 22. 11. 2026): patička, pokladna, Pro kavárny a bistra. */
// 5. 12. 2026 (Lucie): krátce, bez souvětí.
export const VAT_NOTE = "Nejsme plátci DPH, ceny jsou konečné.";
export const VAT_NOTE_SHORT = VAT_NOTE;

/**
 * „Zeptat se na vzorky“ (Lucie 22. 11. 2026): u čajů, ovocných nápojů a koktejlů, ke kterým
 * se vzorky na e-shopu objednat nedají (Svařák Deluxe vzorek má). Jinak null.
 */
export const ASK_SAMPLES_CATEGORIES = ["caje", "ovocne-napoje", "koktejly"] as const;
export const ASK_SAMPLES_EXCEPT_SLUGS = ["svarak-deluxe", "lady-carneval"] as const;
export function askSamplesLink(product: { category: string; slug: string }): { text: string; label: string; href: string } | null {
  if (!(ASK_SAMPLES_CATEGORIES as readonly string[]).includes(product.category)) return null;
  if ((ASK_SAMPLES_EXCEPT_SLUGS as readonly string[]).includes(product.slug)) return null;
  // 22. 11. 2026 (Lucie): u čajů a ovocných nápojů jediná nabídka „Domluvit ochutnání“
  if (product.category === "caje" || product.category === "ovocne-napoje") {
    return { text: "Chcete tento nápoj ochutnat ve své kavárně?", label: "Domluvit ochutnávku", href: `${CAFE_PATH}#napiste-nam` };
  }
  return { text: "Provozujete kavárnu nebo bistro?", label: "Zeptat se na vzorky", href: `${CAFE_PATH}#napiste-nam` };
}

/** Tři otázky před telefonním formulářem na Pro kavárny a bistra (Lucie 22. 11. 2026), odpověď po kliknutí. */
export const CAFE_FAQ_TITLE = "Časté otázky";
export const CAFE_FAQ: { question: string; answer: string }[] = [
  {
    question: "Co dostaneme k první begině zdarma?",
    answer: "K první třílitrové begině Vám přibalíme 2 vzorky polévek a 2 vzorky sirupů zdarma. Platí k jakékoli begině 3 l kromě čajů, pro kavárny, bistra i domácnosti, jednou na zákazníka. K objednávce třílitrové beginy si můžete přidat další vzorky za 49 Kč za kus.",
  },
  {
    question: "Kdy nám objednávka dorazí?",
    answer: "Objednávky posíláme po celé ČR chlazenou přepravou. Objednávky obvykle odesíláme během pár pracovních dnů. Nejpozději je odešleme do 5 pracovních dnů od připsání platby. Jiný termín může být uveden u výrobku nebo při objednávce, případně se na něm domluvíme.",
  },
  {
    question: "Jak dlouho vydrží polévka po otevření?",
    answer: "Polévku skladujte v lednici do 4 °C před otevřením i po něm. Beginu 3 l s kohoutkem spotřebujte po otevření do 14 dnů. Malý sáček (ochutnávka 450 ml, vzorek 200 ml) spotřebujte po otevření do 5 dnů. Vždy rozhoduje datum „Spotřebujte do“ na obalu – otevřením nezačíná nová lhůta, která by ho přesáhla.",
  },
];
export const CAFE_FAQ_ALL = { label: "Všechny časté otázky", href: "/caste-otazky" } as const;

/** Odkazy na nabídku polévek pro kavárny (dokument ChatGPT „SEO pro kavárny“, Lucie 22. 11. 2026). */
export const SOUPS_FOR_CAFES_PATH = "/polevky-pro-kavarny";
export const CAFE_SOUPS_TEASER = {
  text: "Chcete do polední nabídky přidat polévku? Vyberte si ze šesti druhů. V nabídce pro kavárny najdete velikost porce, cenu chlazené dopravy i možnost ochutnat jednotlivé příchutě.",
  label: "Prohlédnout polévky pro svůj podnik",
  // 2. 12. 2026 (Lucie): všechny odkazy pro kavárny vedou na jednu stránku Pro kavárny a bistra
  href: CAFE_PATH,
} as const;
// 22. 11. 2026 (Lucie): odkaz na ceny porcí + první objednávka rovnou na výběr beginy
export const CATEGORY_SOUPS_TEASER = {
  text: "Vybíráte polévky do svého podniku?",
  pricesLabel: "Kolik stojí porce s dopravou?",
  pricesHref: `${CAFE_PATH}#ceny`,
  offerText: "K první třílitrové begině Vám přibalíme 2 vzorky polévek a 2 vzorky sirupů zdarma.",
  label: "Vybrat první balení",
  href: CAFE_PATH,
  // 2. 12. 2026 (Lucie): polévka s sebou byla na e-shopu schovaná
  toGoLabel: "Polévka s sebou: jak ji prodávat v kelímku",
  toGoHref: "/polevka-s-sebou",
} as const;
/** SEO titulek a popis kategorie Čerstvé polévky (dokument ChatGPT). */
export const SOUPS_CATEGORY_SEO = {
  title: "Čerstvé rostlinné polévky v balení 3 l | Begina",
  description: "Vyberte si ze šesti rostlinných polévek z čisté filtrované vody. Třílitrové balení s kohoutkem doručujeme chlazené po celé ČR, domů i do kavárny.",
} as const;

/** Nabídka nahoře na Pro kavárny a bistra (Lucie 22. 11. 2026). */
export const CAFE_OFFER = {
  title: "První objednávka: 1 begina + 4 vzorky zdarma",
  text: "K první třílitrové begině Vám přibalíme 2 vzorky polévek a 2 vzorky sirupů zdarma. Další vzorky po 49 Kč. Platí jednou na zákazníka.",
  orderButton: "Objednat první beginu",
  callButton: "Chci, abyste mi zavolali",
  tableNote: "Begina polévky 3 l stojí 379 Kč a vystačí na 12 porcí po 250 ml. Doprava se řídí hmotností objednávky; příklady platí bez slevy. Osobní odběr ve Viticích u Kolína je po domluvě zdarma.",
} as const;
