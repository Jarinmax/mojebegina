import Link from "next/link";

// Rozcestník Řízení firmy. 29. 11. 2026 (Lucie, audit TOP 5, bod 5): místo
// 25 malých odkazů 6 velkých dlaždic (Obchod, Objednávky, Výroba, Sklad,
// Finance, Bistro) s pododkazy uvnitř a malý řádek „Další“. Žádný odkaz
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
    main: { href: "/rizeni-firmy/obchod", label: "Leady a zákazníci", icon: "📞" },
    more: [{ href: "/rizeni-firmy/obchod/manual", label: "Manuál pro obchodníky", icon: "📘", show: (f) => f.manual === true }],
  },
  {
    title: "Objednávky",
    icon: "📦",
    main: { href: "/rizeni-firmy/objednavky", label: "Všechny objednávky", icon: "📦" },
    more: [
      { href: "/rizeni-firmy/objednavky-po-terminu", label: "Po termínu", icon: "⏰" },
      { href: "/rizeni-firmy/partnersky-program", label: "Partnerský program", icon: "🤝" },
      { href: "/rizeni-firmy/kampan-set", label: "Kampaň set", icon: "🎁", show: eko },
    ],
  },
  {
    title: "Výroba",
    icon: "🏭",
    main: { href: "/rizeni-firmy/vyroba", label: "Co vyrobit a odeslat", icon: "🏭" },
    more: [
      { href: "/rizeni-firmy/recepty", label: "Recepty a postupy", icon: "🥣", show: eko },
      { href: "/rizeni-firmy/etikety", label: "Etikety", icon: "🏷️" },
      { href: "/rizeni-firmy/haccp", label: "HACCP", icon: "🧼" },
    ],
  },
  {
    title: "Sklad",
    icon: "🗄️",
    main: { href: "/rizeni-firmy/vyroba/sklad-hotovych", label: "Hotové výrobky a šarže", icon: "🧃" },
    more: [{ href: "/rizeni-firmy/sklad", label: "Suroviny a obaly", icon: "🗄️", show: eko }],
  },
  {
    title: "Finance",
    icon: "💰",
    main: { href: "/rizeni-firmy/ekonomika", label: "Přehled, příjmy a náklady", icon: "💰", show: eko },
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
    more: [],
  },
];

export const MORE_ITEMS: Item[] = [
  { href: "/rizeni-firmy/fotky-eshop", label: "Fotky na e-shop", icon: "📷" },
  { href: "/rizeni-firmy/mereni-eshopu", label: "Měření e-shopu", icon: "📈" },
  { href: "/rizeni-firmy/doprava-kalkulacka", label: "Doprava CoolBalík", icon: "🚚" },
  { href: "/rizeni-firmy/projekt", label: "Projekt Begina", icon: "🗂️", show: eko },
  { href: "/rizeni-firmy/legislativni-audit", label: "Legislativa", icon: "⚖️", show: eko },
  { href: "/rizeni-firmy/asistent", label: "Asistent ChatGPT", icon: "🤖", show: (f) => f.agent },
  { href: "/rizeni-firmy/ceo", label: "CEO přehled", icon: "🎯", show: (f) => f.ceoFocus },
  { href: "/rizeni-firmy/mapa", label: "Mapa firmy a zápisy", icon: "🧭" },
  // Lucie 29. 11. 2026: stránky týmu zůstávají (smlouva o spolupráci, Petr chodí do výroby)
  { href: "/spoluprace/lucie", label: "Tým: Lucie – spolupráce", icon: "🐝", show: (f) => f.admin },
  { href: "/vyroba/petr", label: "Tým: Petr – výroba", icon: "👨‍🍳", show: (f) => f.admin },
];

const visible = (item: Item, flags: SectionMenuFlags) => !item.show || item.show(flags);

export function visibleTiles(flags: SectionMenuFlags): Array<{ title: string; icon: string; main: Item; more: Item[] }> {
  return MAIN_TILES.filter((t) => visible(t.main, flags)).map((t) => ({ ...t, more: t.more.filter((i) => visible(i, flags)) }));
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
            <Link href={tile.main.href} className="block">
              <h2 className="text-base sm:text-lg font-medium text-begina-primary-900">
                <span aria-hidden className="mr-1.5">{tile.icon}</span>
                {tile.title}
              </h2>
              <p className="mt-0.5 text-sm text-neutral-600 hover:underline">{tile.main.label} →</p>
            </Link>
            {tile.more.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {tile.more.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="inline-block rounded-full bg-begina-primary-50 px-2.5 py-1 text-xs font-medium text-begina-primary-900 hover:bg-begina-primary-100"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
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
