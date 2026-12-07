import Link from "next/link";

const JARDA_USER_ID = "06240ac4-c050-47ea-998c-6c81389edf9f"; // Jaroslav Blahout (= DAILY_CALL_LEAD_OWNER_USER_ID)

// Rozcestník Řízení firmy. 29. 11. 2026 (Lucie, audit TOP 5, bod 5): místo
// 25 malých odkazů 6 velkých dlaždic (Obchod, Objednávky, Výroba, Sklad,
// Finance, Bistro) s pododkazy uvnitř a malý řádek „Další“.
// 29. 11. 2026 večer (Lucie, kompromis pro Jarina): dlaždice zůstávají, ale
// odkazy nesou PŮVODNÍ názvy, které Jarin zná („Výroba a expedice“, „Sklad
// hotových výrobků“…), hlavní odkaz je velké tlačítko a pododkazy jsou vidět hned. Žádný odkaz
// nezmizel, jen je seskupený. Oprávnění se tu NEROZHODUJÍ — stránka předává
// hotové příznaky, skutečné vynucení je na cílových stránkách a v datové vrstvě.
export type SectionMenuFlags = {
  /** Jen Jaroslav a Lucie (isInvoiceIssuer) — Ekonomika, Receptury, Projekt, Legislativa. */
  ekonomika: boolean;
  ceoFocus: boolean;
  sklad: boolean;
  agent: boolean;
  /** Spolupracovníci — jen role ADMIN. */
  admin: boolean;
  /** Manuál pro obchodníky — jen Viner, Lucie a Blahout (canReadSalesManual). */
  manual?: boolean;
};

type Item = { href: string; label: string; icon: string; show?: (f: SectionMenuFlags) => boolean };
type Tile = { title: string; icon: string; main: Item; more: Item[] };

const eko = (f: SectionMenuFlags) => f.ekonomika;

export const MAIN_TILES: Tile[] = [
  {
    title: "Obchod",
    icon: "📞",
    main: { href: "/rizeni-firmy/obchod", label: "Obchod / CRM", icon: "📞" },
    more: [{ href: "/rizeni-firmy/obchod/manual", label: "Manuál pro obchodníky", icon: "📘", show: (f) => f.manual === true }],
  },
  {
    title: "Objednávky",
    icon: "📦",
    main: { href: "/rizeni-firmy/objednavky", label: "Objednávky", icon: "📦" },
    more: [
      { href: "/rizeni-firmy/objednavky-po-terminu", label: "Objednávky po termínu", icon: "⏰" },
      { href: "/rizeni-firmy/partnersky-program", label: "Partnerský program", icon: "🤝" },
      { href: "/rizeni-firmy/kampan-set", label: "Kampaň set", icon: "🎁", show: eko },
      { href: "/rizeni-firmy/doprava-kalkulacka", label: "Doprava CoolBalík", icon: "🚚" },
    ],
  },
  {
    title: "Výroba",
    icon: "🏭",
    main: { href: "/rizeni-firmy/vyroba", label: "Výroba a expedice", icon: "🏭" },
    more: [
      { href: "/rizeni-firmy/recepty", label: "Recepty", icon: "🥣", show: eko },
      { href: "/rizeni-firmy/etikety", label: "Etikety", icon: "🏷️" },
      { href: "/rizeni-firmy/haccp", label: "HACCP", icon: "🧼" },
    ],
  },
  {
    title: "Sklad",
    icon: "🗄️",
    main: { href: "/rizeni-firmy/vyroba/sklad-hotovych", label: "Sklad hotových výrobků", icon: "🧃" },
    more: [{ href: "/rizeni-firmy/sklad", label: "Sklad surovin a obalů", icon: "🗄️", show: eko }],
  },
  {
    title: "Finance",
    icon: "💰",
    main: { href: "/rizeni-firmy/ekonomika", label: "Finance", icon: "💰", show: eko },
    more: [
      { href: "/rizeni-firmy/faktury", label: "Faktury", icon: "🧾", show: eko },
      { href: "/rizeni-firmy/receptury", label: "Náklady a marže", icon: "💰", show: eko },
      { href: "/rizeni-firmy/receptury/cenik", label: "Ceník surovin a obalů", icon: "🧾", show: eko },
    ],
  },
  {
    title: "Bistro",
    icon: "🧾",
    main: { href: "/rizeni-firmy/pokladna", label: "Pokladna bistra", icon: "🧾", show: (f) => f.sklad },
    // Jarin 2. 12. 2026: zápisník bistra (myšlenky, údaje, hlas, fotky, dokumenty) — jen Jaroslav a Lucie.
    // Lucie 4. 12. 2026: lidé z bistra patří do Bistra, ne do „Další“ (jen přesun, odkazy i práva stejné).
    more: [
      { href: "/rizeni-firmy/bistro/zapisnik", label: "Zápisník bistra", icon: "📒", show: eko },
      { href: "/rizeni-firmy/brigadnici/menu", label: "Týdenní menu", icon: "🍽", show: eko },
    ],
  },
];

// Lucie 4. 12. 2026: místo řádku „Další“ dvě nové dlaždice E-shop a Kancelář
// (jen přeskupení – odkazy i práva stejné). MORE_ITEMS zůstává prázdné.
MAIN_TILES.push(
  {
    // Lucie 4. 12. 2026: lidé mají vlastní dlaždici – brigádníci i Jarda Blahout.
    title: "Tým",
    icon: "👥",
    main: { href: "/rizeni-firmy/brigadnici", label: "Brigádníci", icon: "👷", show: eko },
    more: [
      { href: "/rizeni-firmy/kontrola-brigadniku", label: "Kontrola úkolů brigádníků", icon: "🔍" },
      { href: `/rizeni-firmy/brigadnici/kontrolor/${JARDA_USER_ID}`, label: "Jarda Blahout – karta a úkoly", icon: "🧑‍💼", show: eko },
      { href: "/prace/odmeny", label: "Jarda Blahout – zákazníci a odměny", icon: "💼", show: eko },
      { href: "/prace/pozadavky", label: "Požadavky týmu", icon: "📨", show: eko },
    ],
  },
  {
    title: "E-shop",
    icon: "🛒",
    main: { href: "/rizeni-firmy/mereni-eshopu", label: "Měření e-shopu", icon: "📈" },
    more: [{ href: "/rizeni-firmy/fotky-eshop", label: "Fotky, videa a letáky", icon: "📷" }],
  },
  // Lucie 7. 12. 2026: samostatná sekce na úřední dopisy (jen Jaroslav a Lucie).
  {
    title: "Úřady a dopisy",
    icon: "🏛️",
    main: { href: "/rizeni-firmy/urady", label: "Úřady a dopisy", icon: "🏛️", show: eko },
    more: [],
  },
  {
    title: "Kancelář",
    icon: "🗂️",
    main: { href: "/rizeni-firmy/organizer", label: "Organizér (mise dne)", icon: "✅", show: eko },
    more: [
      // Lucie 5. 12. 2026: všechny smlouvy a dohody na jednom místě (jen Jaroslav a Lucie).
      { href: "/rizeni-firmy/smlouvy", label: "Smlouvy a dohody", icon: "✍️", show: eko },
      { href: "/rizeni-firmy/projekt", label: "Projekt Begina (všechna vlákna)", icon: "🗂️", show: eko },
      { href: "/rizeni-firmy/legislativni-audit", label: "Legislativní audit", icon: "⚖️", show: eko },
      { href: "/rizeni-firmy/asistent", label: "Asistent ChatGPT", icon: "🤖", show: (f) => f.agent },
      { href: "/rizeni-firmy/mapa", label: "Mapa firmy a zápisy", icon: "🧭" },
      { href: "/rizeni-firmy/ceo", label: "CEO přehled", icon: "🎯", show: (f) => f.ceoFocus },
      // Lucie 29. 11. 2026: stránky týmu zůstávají (smlouva o spolupráci, Petr chodí do výroby)
      { href: "/spoluprace/lucie", label: "Lucie — spolupráce", icon: "🐝", show: (f) => f.admin },
      { href: "/vyroba/petr", label: "Petr — výroba", icon: "👨‍🍳", show: (f) => f.admin },
    ],
  },
);

export const MORE_ITEMS: Item[] = [];

const visible = (item: Item, flags: SectionMenuFlags) => !item.show || item.show(flags);

export function visibleTiles(flags: SectionMenuFlags): Array<{ title: string; icon: string; main: Item; more: Item[] }> {
  // Když hlavní odkaz dlaždice uživatel nevidí, ale některý pododkaz ano (např. Kontrola
  // úkolů brigádníků v Bistru), dlaždice zůstane a hlavním tlačítkem se stane první viditelný pododkaz.
  return MAIN_TILES.flatMap((t) => {
    const more = t.more.filter((i) => visible(i, flags));
    if (visible(t.main, flags)) return [{ ...t, more }];
    if (more.length === 0) return [];
    return [{ ...t, main: more[0], more: more.slice(1) }];
  });
}

export function visibleMore(flags: SectionMenuFlags): Item[] {
  return MORE_ITEMS.filter((i) => visible(i, flags));
}

export default function SectionMenu({ flags }: { flags: SectionMenuFlags }) {
  const tiles = visibleTiles(flags);
  const more = visibleMore(flags);
  return (
    <nav aria-label="Oddíly Řízení firmy" className="mb-6">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
        {tiles.map((tile) => (
          <section key={tile.title} className="bg-white border border-neutral-200 rounded-2xl p-3 sm:p-4 min-w-0 hover:border-begina-primary-300 transition-colors">
            {/* Lucie 4. 12. 2026: název sekce velký a výrazný, ať je hned vidět, co kde je. */}
            <h2 className="-mx-3 -mt-3 sm:-mx-4 sm:-mt-4 mb-1 flex items-center gap-2 rounded-t-2xl border-b border-[#A8DCD6] bg-[#E3F4F2] px-3 py-2.5 sm:px-4 sm:py-3 text-lg sm:text-xl font-bold text-[#0F5E5A]">
              <span aria-hidden>{tile.icon}</span>
              {tile.title}
            </h2>
            {/* Lucie 4. 12. 2026: všechny odkazy v dlaždici stejně (žádné „hlavní zelené“ a „vedlejší“). */}
            <ul className="mt-1.5 divide-y divide-neutral-100">
              {[tile.main, ...tile.more].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="flex items-center gap-2 rounded-lg px-2 py-2.5 text-sm sm:text-[15px] font-medium text-begina-primary-900 hover:bg-[#E3F4F2] active:bg-[#CDEBE7]"
                  >
                    <span aria-hidden className="w-5 shrink-0 text-center">{item.icon}</span>
                    <span className="min-w-0 flex-1 leading-tight">{item.label}</span>
                    <span aria-hidden className="text-neutral-300">›</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {more.length > 0 && (
        <div className="mt-4">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Další</p>
          <ul className="flex flex-wrap gap-1.5">
            {more.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-sm text-begina-primary-900 hover:border-begina-primary-300"
                >
                  <span aria-hidden>{item.icon}</span>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </nav>
  );
}
