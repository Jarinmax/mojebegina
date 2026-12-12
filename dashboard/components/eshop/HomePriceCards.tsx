import { ArrowRight } from "lucide-react";
import { VAT_NOTE } from "@/lib/eshop/cafePage";
import ShopLink from "./ShopLink";

// 22. 11. 2026 (Lucie, návrh ChatGPT): pod úvodem „Kolik stojí porce s dopravou?“ — dvě celé
// klikací karty (3 balení po 3 l, ceny výrobků i dopravy ze stejného zdroje jako košík),
// pod nimi „Nakupujete domů?“. Celkové částky a výpočet jsou na odkazovaných stránkách.
export type PriceCard = { label: string; price: string; /** malým písmem hned za cenou, např. „za sklenici“ */ priceSuffix?: string; note: string; href: string };

export const HOME_PRICES_TITLE = "Kolik Vás vyjde jedna porce?";
export const HOME_SHOP_TITLE = "Nakupujete domů?";

const czk = (value: number) => `${value.toLocaleString("cs-CZ", { maximumFractionDigits: 2 })} Kč`;

/** Karty z vypočtených řádků (soupPortionRows / syrupDrinkRows pro 3 balení). */
export function homePriceCards(soup: { order: string; portions: number; perPortionKc: number }, drink: { portions: number; perPortionKc: number }, soupSmall?: { order: string; perPortionKc: number }): PriceCard[] {
  const nb = (t: string) => t.replace(/ /g, "\u00a0");
  return [
    // 27. 11. 2026 (Lucie): přesné znění; „3 × 3 l“ s nezalomitelnými mezerami
    // 1. 12. 2026 (Lucie): „od“ cena při 5 beginách (pořád nejnižší pásmo dopravy do 14,99 kg); dřív 3 × 3 l = 39 Kč
    { label: "Polévka (250 ml)", price: `od ${czk(Math.round(soup.perPortionKc))}`, priceSuffix: "za porci včetně dopravy", note: `Při ${nb(soup.order)} (${soup.portions} porcí).` + (soupSmall ? ` Při ${nb(soupSmall.order)} vyjde porce na ${czk(Math.round(soupSmall.perPortionKc))}.` : ""), href: "/pro-kavarny#ceny" },
    { label: "Limonáda nebo horký nápoj (200 ml)", price: `od ${czk(drink.perPortionKc)}`, priceSuffix: "za porci včetně dopravy", note: `Z 3\u00a0×\u00a03\u00a0l sirupu připravíte až ${drink.portions} porcí limonády nebo horkého nápoje.`, href: "/bylinkove-sirupy-pro-kavarny" },
  ];
}

export default function HomePriceCards({ cards, setSlug, setPriceKc = 189, showShop = true }: { cards: readonly PriceCard[]; setSlug: string; setPriceKc?: number; /** 28. 11. 2026: na úvodu vypnuto – cestu „Domů“ nabízí dlaždice pod úvodem */ showShop?: boolean }) {
  return (
    <section className="max-w-6xl mx-auto px-4 pt-8 sm:pt-10" aria-labelledby="ceny-porci">
      <h2 id="ceny-porci" className="font-serif text-[1.75rem] sm:text-[2.25rem] leading-tight text-[#2A2622] text-center">
        {HOME_PRICES_TITLE}
      </h2>
      <ul className="mt-4 sm:mt-5 grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        {cards.map((card) => (
          <li key={card.href}>
            <ShopLink
              href={card.href}
              className="group block h-full rounded-2xl bg-[#F4EEE2] hover:bg-[#EDE5D8] transition-colors px-5 py-3.5 sm:px-6 sm:py-4"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="text-base font-medium text-[#2A2622]">{card.label}</span>
                <ArrowRight className="w-5 h-5 shrink-0 text-[#2A2622] transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </span>
              <span className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <span className="font-serif text-[2.1rem] sm:text-[2.5rem] leading-none text-[#2A2622] whitespace-nowrap">{card.price}</span>
                {card.priceSuffix && <span className="text-lg sm:text-xl text-[#2A2622]">{card.priceSuffix}</span>}
              </span>
              <span className="mt-1.5 block text-base text-neutral-700">{card.note}</span>
            </ShopLink>
          </li>
        ))}
      </ul>
      {/* 5. 12. 2026 (Lucie): DPH hned u cen na úvodu */}
      <p className="mt-3 text-center text-sm text-neutral-600">{VAT_NOTE}</p>
      {showShop && <div className="mt-8 border-t border-[#E3DED0] pt-6 flex flex-col md:flex-row md:items-center gap-3 md:gap-10">
        <h2 className="font-serif text-[1.75rem] sm:text-[2rem] leading-tight text-[#2A2622] md:flex-1">{HOME_SHOP_TITLE}</h2>
        <div className="flex flex-wrap gap-x-10 gap-y-3 text-lg font-medium text-[#2A2622]">
          <ShopLink href="/nakupuji-domu" className="inline-flex items-center gap-2 underline underline-offset-4">
            Nakoupit domů <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </ShopLink>
          <ShopLink href={`/produkt/${setSlug}`} className="inline-flex items-center gap-2 underline underline-offset-4">
            Sada 5 sirupů za {setPriceKc} Kč <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </ShopLink>
          <ShopLink href="/produkt/ochutnavka-polevek-3x450" className="inline-flex items-center gap-2 underline underline-offset-4">
            Ochutnat 3 polévky za 299 Kč <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </ShopLink>
          {/* 4 vzorky zdarma platí i pro domácnosti (Lucie 24. 11. 2026) */}
          <ShopLink href="/pro-kavarny#vyber-beginy" className="inline-flex items-center gap-2 underline underline-offset-4">
            4 vzorky zdarma k první begině <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </ShopLink>
        </div>
      </div>}
    </section>
  );
}
