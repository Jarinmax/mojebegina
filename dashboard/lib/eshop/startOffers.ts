// Nabídka ochutnávek pro karty „Jak začít“ (Pro kavárny i Nakupuji domů, 24. 11. 2026):
// ceny ze stejných údajů jako košík, chlazená doprava podle hmotnosti a aktuálního příplatku.
import type { CafeStartCardsProps } from "@/components/eshop/CafeStartCards";
import { coldShippingPrice } from "./shippingRates";
import { isSoupPack } from "./soupPack";
import { isTastingSet } from "./tastingSet";
import type { Product } from "./types";
import { isTastingBegina } from "./cafeTasting";
import { ZASILKOVNA_STANDARD_KC } from "./zasilkovna";

export function startCardOffers(products: readonly Product[]): CafeStartCardsProps {
  const packProduct = products.find(isSoupPack);
  const packCold = packProduct ? coldShippingPrice(packProduct.variants[0]?.weightGrams ?? 1500) : null;
  const soupPack = packProduct?.variants[0] ? { priceKc: packProduct.variants[0].priceKc, coldShippingKc: packCold && packCold.ok ? packCold.priceKc : null } : null;
  const setProduct = products.find(isTastingSet);
  const syrupSet = setProduct?.variants[0] ? { priceKc: setProduct.variants[0].priceKc, includesShipping: setProduct.tastingCampaign !== undefined } : null;
  // 2. 12. 2026 (Lucie): u všech karet ukázat cenu i s dopravou
  const beginaPrices = products.flatMap((product) => product.variants.filter((variant) => variant.soldOut !== true && isTastingBegina(product, variant)).map((variant) => ({ priceKc: variant.priceKc, grams: variant.weightGrams ?? 3000 })));
  const cheapest = beginaPrices.sort((a, b) => a.priceKc - b.priceKc)[0];
  const beginaCold = cheapest ? coldShippingPrice(cheapest.grams + 700) : null;
  const begina = cheapest ? { priceKc: cheapest.priceKc, coldShippingKc: beginaCold && beginaCold.ok ? beginaCold.priceKc : null } : null;
  return { soupPack, syrupSet: syrupSet ? { ...syrupSet, zasilkovnaKc: ZASILKOVNA_STANDARD_KC } : null, begina };
}
