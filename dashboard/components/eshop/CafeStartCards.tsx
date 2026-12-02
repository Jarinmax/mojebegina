// Tři karty hned pod úvodem stránky Pro kavárny a bistra (zadání Lucie / ChatGPT 24. 11. 2026):
// první begina se vzorky, ochutnávka 3 polévek, ochutnávka 5 sirupů. Na počítači vedle sebe,
// na mobilu pod sebou. Ceny přichází ze serveru ze stejných údajů jako košík.
import ShopLink from "./ShopLink";
import { formatPrice } from "@/lib/format";
import { CAFE_TASTING_GIFT_TEXT } from "@/lib/eshop/cafeTasting";
import { SOUP_PACK_SLUG } from "@/lib/eshop/soupPack";
import { SET_SLUG } from "@/lib/eshop/tastingSet";

export type CafeStartCardsProps = {
  soupPack: { priceKc: number; coldShippingKc: number | null } | null;
  syrupSet: { priceKc: number; includesShipping: boolean; zasilkovnaKc?: number } | null;
  /** nejlevnější begina 3 l v akci (polévka) a chlazená doprava begina + vzorky */
  begina?: { priceKc: number; coldShippingKc: number | null } | null;
  /** kam vede „Vybrat beginu a vzorky“ – na Pro kavárny kotva na stejné stránce, odjinud celá adresa */
  beginaHref?: string;
  className?: string;
  /** 28. 11. 2026: menší karty vedle videa, aby bylo všechno na první obrazovce */
  compact?: boolean;
};

const CARD = "rounded-2xl bg-white p-5 flex flex-col";
const TITLE = "font-serif text-xl text-[#2A2622]";
const TEXT = "mt-2 text-base leading-normal text-neutral-700 flex-1";
const BUTTON = "mt-4 inline-flex items-center justify-center rounded-lg font-semibold px-5 h-12 text-base";
const CARD_C = "rounded-2xl bg-white p-4 flex flex-col";
const TITLE_C = "font-serif text-lg leading-tight text-[#2A2622]";
const TEXT_C = "mt-1.5 text-sm leading-snug text-neutral-700 flex-1";
const BUTTON_C = "mt-3 inline-flex items-center justify-center rounded-lg font-semibold px-3 h-10 text-sm";

export default function CafeStartCards({ soupPack, syrupSet, begina = null, beginaHref = "#vyber-beginy", className = "-mt-4", compact = false }: CafeStartCardsProps) {
  const card = compact ? CARD_C : CARD;
  const title = compact ? TITLE_C : TITLE;
  const text = compact ? TEXT_C : TEXT;
  const button = compact ? BUTTON_C : BUTTON;
  return (
    <section aria-label="Jak začít" className={`grid grid-cols-1 md:grid-cols-3 ${compact ? "gap-3" : "gap-4"} ${className}`}>
      {/* 2. 12. 2026 (Lucie): nabídka vzorků musí být hned vidět — červený rámeček a jasný název */}
      <div className={`${card} border-2 border-[#A51C1C] bg-[#FBF3E6]`}>
        <p className="text-xs font-semibold uppercase tracking-wide text-[#A51C1C]">🎁 Nejlepší začátek</p>
        <h2 className={title}>Třílitrová begina a čtyři vzorky zdarma</h2>
        <p className={text}>
          {CAFE_TASTING_GIFT_TEXT}
          {begina && begina.coldShippingKc !== null && (
            <span className="mt-2 block font-semibold text-[#2A2622]">
              Polévka 3 l od {formatPrice(begina.priceKc)}, s chlazenou dopravou {formatPrice(begina.priceKc + begina.coldShippingKc)}
            </span>
          )}
        </p>
        {beginaHref.startsWith("#") ? (
          <a href={beginaHref} className={`${button} bg-[#A51C1C] hover:bg-[#8C1717] text-white`}>
            Vybrat beginu a vzorky
          </a>
        ) : (
          <ShopLink href={beginaHref} className={`${button} bg-[#A51C1C] hover:bg-[#8C1717] text-white`}>
            Vybrat beginu a vzorky
          </ShopLink>
        )}
      </div>
      {soupPack && (
        <div className={`${card} border border-[#EDE5D8]`}>
          <h2 className={title}>Ochutnávka 3 polévek</h2>
          <p className={text}>
            Vyberte si tři různé polévky po 450 ml. Při odběru ve Viticích u Kolína zaplatíte {formatPrice(soupPack.priceKc)}
            {soupPack.coldShippingKc !== null ? `, s chlazenou dopravou ${formatPrice(soupPack.priceKc + soupPack.coldShippingKc)}` : ""}.
          </p>
          <ShopLink href={`/produkt/${SOUP_PACK_SLUG}#vyber`} className={`${button} border-2 border-[#A51C1C] text-[#A51C1C] hover:bg-[#FBF3E6]`}>
            Vybrat 3 polévky
          </ShopLink>
        </div>
      )}
      {syrupSet && (
        <div className={`${card} border border-[#EDE5D8]`}>
          <h2 className={title}>Ochutnávka 5 sirupů</h2>
          <p className={text}>
            Vyberte si pět příchutí po 100 ml. Set posíláme i Zásilkovnou.
            <span className="mt-2 block font-semibold text-[#2A2622]">
              {formatPrice(syrupSet.priceKc)}
              {syrupSet.includesShipping
                ? " včetně dopravy Zásilkovnou"
                : syrupSet.zasilkovnaKc
                  ? `, se Zásilkovnou ${formatPrice(syrupSet.priceKc + syrupSet.zasilkovnaKc)}`
                  : " + doprava"}
            </span>
          </p>
          <ShopLink href={`/produkt/${SET_SLUG}#vyber`} className={`${button} border-2 border-[#A51C1C] text-[#A51C1C] hover:bg-[#FBF3E6]`}>
            Vybrat 5 sirupů
          </ShopLink>
        </div>
      )}
    </section>
  );
}
