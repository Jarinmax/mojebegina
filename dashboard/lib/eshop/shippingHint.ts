// DOPRAVA DŘÍV (21. 11. 2026, Lucie) — cena dopravy vidět už na produktu a
// v košíku, ne až v pokladně. Ceny se nemění: počítá se stejným ceníkem
// jako pokladna (shippingRates.ts, zasilkovna.ts). Čisté funkce.
import { formatPrice as formatKc } from "@/lib/format";
import { BOX_WEIGHT_GRAMS, boxWeightLines } from "./boxOption";
import { COLD_SHIPPING_RULES, cartWeight, coldShippingPrice } from "./shippingRates";
import { isTastingSet } from "./tastingSet";
import { isCafeTastingSku } from "./cafeTasting";
import { ZASILKOVNA_BOX_KC, ZASILKOVNA_MAX_POUCHES, ZASILKOVNA_STANDARD_KC, quoteZasilkovna } from "./zasilkovna";

/** Begina 3 l: polévky, čaje a nápoje 3 kg; sirupy jsou těžší (3 826 g
 *  i s krabicí, vážila Lucie) — proto se bere skutečná hmotnost z katalogu. */
const BEGINA_GRAMS = 3000;
const isBegina = (variant: { volumeMl: number | null }) => (variant.volumeMl ?? 0) >= 2900;
/** Nejtěžší begina v katalogu (sirup i s krabicí) — když v košíku žádná begina není, slib musí platit pro každou. */
const HEAVIEST_BEGINA_GRAMS = 3826;

function beginyText(count: number): string {
  if (count === 1) return "1 begina 3 l";
  if (count >= 2 && count <= 4) return `${count} beginy 3 l`;
  return `${count} begin 3 l`;
}

/** Nejlevnější pásmo chlazené dopravy, např. „od 267 Kč (do 15 kg, to jsou 4 beginy 3 l)“. */
export function productShippingNote(beginaGrams: number | null = null): string {
  const first = COLD_SHIPPING_RULES[0];
  const nextFromKg = COLD_SHIPPING_RULES[1].fromKg;
  const fits = Math.floor(((nextFromKg * 1000) - 1) / (beginaGrams && beginaGrams > 0 ? beginaGrams : BEGINA_GRAMS));
  // „bez krabice“ jen u lehčích begin (polévky, čaje…); sirup 3 826 g je už i s krabicí (ChatGPT re-audit, Lucie 12. 12. 2026)
  const noBox = beginaGrams !== null && beginaGrams > 0 && beginaGrams < 3500 ? " bez krabice" : "";
  return `Chlazená doprava po celé ČR od ${formatKc(first.priceKc)} (pod ${nextFromKg} kg, to jsou až ${beginyText(fits)}${noBox}). Osobní odběr ve Viticích u Kolína zdarma.`;
}

type HintLine = {
  sku: string;
  quantity: number;
  product: { category: string; slug: string };
  variant: { sku?: string; volumeMl: number | null; weightGrams: number | null };
  /** vzorek zdarma – do hmotnosti se nepočítá, stejně jako v pokladně */
  free?: boolean;
};

/**
 * main/extra = původní věty (pokladna, testy). Pro přehledný košík (Lucie 8. 12. 2026):
 * shippingKc = cena dopravy do součtu (u Zásilkovny ta levnější, s „od“), fitsMore = krátká poznámka.
 */
export type CartShippingHint = {
  main: string;
  extra: string | null;
  shippingKc?: number | null;
  shippingFrom?: boolean;
  fitsMore?: string | null;
  /** Krabice posunuly dopravu do vyššího pásma (Lucie 12. 12. 2026, audit Muse). */
  boxWarning?: string | null;
};

/**
 * Věta o dopravě pro košík. null = nejde spočítat spolehlivě (paušální režim,
 * set sirupů, chybí hmotnost) → košík ukáže původní větu.
 */
export function cartShippingHint(
  lines: readonly HintLine[],
  // boxes = počet zaškrtnutých kartonových krabic (126 g/ks). Lucie 12. 12. 2026: košík je
  // musí vážit stejně jako pokladna, jinak košík ukázal 267 Kč a pokladna 379 Kč.
  options: { weightMode: boolean; zasilkovna: boolean; boxes?: number }
): CartShippingHint | null {
  if (!options.weightMode || lines.length === 0) return null;
  if (lines.some((line) => isTastingSet({ slug: line.product.slug }))) return null;
  const boxes = options.boxes && options.boxes > 0 ? Math.floor(options.boxes) : 0;
  const weight = cartWeight([
    ...lines.filter((line) => !line.free && !isCafeTastingSku(line.sku)).map((line) => ({ sku: line.sku, quantity: line.quantity, weightGrams: line.variant.weightGrams })),
    ...boxWeightLines(boxes),
  ]);
  if (!weight.ok) return null;
  const cold = coldShippingPrice(weight.grams);
  if (!cold.ok) {
    return { main: "Objednávka je nad limit chlazené přepravy — dopravu domluvíme individuálně.", extra: "Osobní odběr ve Viticích u Kolína zdarma." };
  }
  if (options.zasilkovna) {
    const zas = quoteZasilkovna(lines);
    if (zas.available) {
      return {
        main: `Doprava pro váš košík: Zásilkovnou ${formatKc(zas.priceKc)}, nebo chlazeně ${formatKc(cold.priceKc)}.`,
        extra: "Osobní odběr ve Viticích u Kolína zdarma.",
        shippingKc: Math.min(zas.priceKc, cold.priceKc),
        shippingFrom: true,
        fitsMore: `Zásilkovnou ${formatKc(zas.priceKc)}, chlazeně ${formatKc(cold.priceKc)}.`,
      };
    }
  }
  // Bez hmotnosti v závorce (Lucie 24. 11. 2026): skutečná váha se může o pár gramů lišit.
  const main = `Chlazená doprava pro váš košík: ${formatKc(cold.priceKc)}.`;
  const index = COLD_SHIPPING_RULES.indexOf(cold.rule);
  const next = COLD_SHIPPING_RULES[index + 1];
  if (!next) return { main, extra: "Osobní odběr ve Viticích u Kolína zdarma.", shippingKc: cold.priceKc, fitsMore: null, boxWarning: boxBandWarning(lines, boxes, cold.priceKc) };
  // Další pásmo začíná PŘESNĚ na své hranici (15 kg = už 379 Kč), proto −1 g.
  const room = next.fromKg * 1000 - weight.grams - 1;
  // Počítá se se skutečnou hmotností nejtěžší beginy v košíku (polévka 2 950 g, sirup 3 826 g) —
  // stejná čísla jako v pokladně. Bez beginy v košíku nejtěžší begina vůbec, ať slib platí vždy.
  const beginaWeights = lines.filter((line) => isBegina(line.variant)).map((line) => line.variant.weightGrams ?? 0).filter((grams) => grams > 0);
  const unit = beginaWeights.length > 0 ? Math.max(...beginaWeights) : HEAVIEST_BEGINA_GRAMS;
  const fits = room > 0 ? Math.floor(room / unit) : 0;
  // Když zákazník krabice volí, další begina by ji asi měla taky – řekneme obojí (Lucie 12. 12. 2026).
  const fitsBoxed = boxes > 0 && room > 0 ? Math.floor(room / (unit + BOX_WEIGHT_GRAMS)) : fits;
  const boxNote =
    fitsBoxed < fits ? (fitsBoxed >= 1 ? ` bez krabice (s krabicí ${fitsBoxed})` : " bez krabice (s krabicí už ne)") : "";
  const upTo = `${next.fromKg.toLocaleString("cs-CZ")} kg`;
  const extra =
    fits >= 1
      ? `Pod ${upTo} platíte pořád ${formatKc(cold.priceKc)} — ${fits === 1 ? "vejde se" : "vejdou se"} ještě ${beginyText(fits)}${boxNote}. Osobní odběr ve Viticích u Kolína zdarma.`
      : "Osobní odběr ve Viticích u Kolína zdarma.";
  const fitsMore = fits >= 1 ? `Za stejnou cenu ${fits === 1 ? "se vejde" : "se vejdou"} ještě ${beginyText(fits)}${boxNote}.` : null;
  return { main, extra, shippingKc: cold.priceKc, fitsMore, boxWarning: boxBandWarning(lines, boxes, cold.priceKc) };
}

/** Sirupy (Lucie 12. 12. 2026, audit ChatGPT): levnější Zásilkovna hned u ceny, ne až níž na stránce. */
export function syrupZasilkovnaNote(): string {
  return `Jednu beginu 3 l pošleme Zásilkovnou za ${formatKc(ZASILKOVNA_STANDARD_KC)}, 1–${ZASILKOVNA_MAX_POUCHES} sáčky za ${formatKc(ZASILKOVNA_STANDARD_KC + ZASILKOVNA_BOX_KC)} (včetně krabice).`;
}

/** Upozornění, když až krabice zvednou chlazenou dopravu do dražšího pásma; jinak null. */
function boxBandWarning(lines: readonly HintLine[], boxes: number, priceWithBoxesKc: number): string | null {
  if (boxes <= 0) return null;
  const bare = cartWeight(lines.filter((line) => !line.free && !isCafeTastingSku(line.sku)).map((line) => ({ sku: line.sku, quantity: line.quantity, weightGrams: line.variant.weightGrams })));
  if (!bare.ok) return null;
  const without = coldShippingPrice(bare.grams);
  if (!without.ok || without.priceKc >= priceWithBoxesKc) return null;
  return `Krabice zvedly chlazenou dopravu na ${formatKc(priceWithBoxesKc)}. Bez krabic by stála ${formatKc(without.priceKc)}.`;
}

/**
 * Cena porce polévky v košíku (Lucie 12. 12. 2026, audit Muse): jen když jsou v košíku
 * placené beginy 3 l polévky. Celková cena košíku včetně dopravy a krabic / (beginy × 12 porcí).
 */
export function cartSoupPortion(lines: readonly HintLine[], totalWithShippingKc: number): { portions: number; perPortionKc: number } | null {
  const paid = lines.filter((line) => !line.free);
  if (paid.length === 0 || !paid.every((line) => line.product.category === "polevky" && isBegina(line.variant))) return null;
  const portions = paid.reduce((sum, line) => sum + line.quantity, 0) * 12;
  if (portions <= 0 || totalWithShippingKc <= 0) return null;
  return { portions, perPortionKc: Math.round((totalWithShippingKc / portions) * 100) / 100 };
}
