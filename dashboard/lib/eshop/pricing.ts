// E-shop 1.0 (náhled) — výpočet ceny objednávky. Jediné místo, kde
// vzniká cena: ceny balení z katalogu v DB (předaného jako CatalogIndex),
// cena dopravy ze shipping.ts (quoteShipping — paušál, nebo podle hmotnosti
// balení z katalogu). Klient posílá jen sku + množství + id způsobu doručení.
//
// Řádek má stejná pole jako CreateOrderValue.items v
// lib/data/orderValidation.ts (name/quantity/unitPriceKc/lineTotalKc),
// aby se z něj dal později přímo založit řádek v `orders`/`order_items`.

import type { CatalogIndex } from "./catalogIndex";
import { isOrderable, lineName } from "./productRules";
import { PICKUP_METHOD_ID, getShippingMethod, quoteShipping, quoteZasilkovnaShipping, type ShippingMethod, type ShippingMode } from "./shipping";
import type { ShippingDestination } from "./shipping";
import { SK_FOOD_INFO } from "./skFoodInfo";
import { OPERATOR } from "./infoPages";
import { MAX_CART_LINES, MAX_QUANTITY_PER_LINE } from "./cart";
import type { AppliedCoupon } from "./coupons";
import { isCafeTastingAlcohol, CAFE_TASTING_MAX_PER_ITEM, CAFE_TASTING_NEEDS_BEGINA, CAFE_TASTING_NO_ZASILKOVNA, CAFE_TASTING_ONE_EACH, CAFE_TASTING_PICKUP_ONLY, cartHasTastingBegina, freeTastingSkus, isCafeTastingSku, isSoupSampleSku } from "./cafeTasting";
import { SOUP_PACK_NEEDS_CHOICE, SOUP_PACK_NO_ZASILKOVNA, isSoupPack, soupChoiceFromSku } from "./soupPack";
import { SET_NEEDS_CHOICE, SET_ONLY_NOT_COLD, choiceFromSku, isTastingSet, remainingLabel, withChoice } from "./tastingSet";
import { BOX_NAME, BOX_PRICE_KC, BOX_SKU, boxWeightLines, clampBoxes, isBoxEligible } from "./boxOption";

export type PricedLine = {
  sku: string;
  name: string;
  quantity: number;
  unitPriceKc: number;
  lineTotalKc: number;
};

export type PricedCart = {
  lines: PricedLine[];
  shipping: ShippingMethod;
  subtotalKc: number;
  shippingKc: number;
  totalKc: number;
  /** Hmotnost košíku v gramech (jen doprava podle hmotnosti), jinak null. */
  weightGrams: number | null;
  /** Košík obsahuje alkohol — pokladna musí vyžadovat potvrzení 18+. */
  containsAgeRestricted: boolean;
  /** Sleva ze slevových kódů (coupons.ts); 0 = bez slevy. totalKc = subtotal − discount + shipping. */
  discountKc: number;
  /** Uplatněné slevové kódy (malými písmeny) a sleva každého z nich. */
  coupons: AppliedCoupon[];
  /**
   * Volitelné krabice (boxOption.ts) — samostatný řádek mimo zboží: slevové
   * kódy se z něj nepočítají. totalKc = subtotal − discount + shipping + krabice.
   */
  packaging?: PricedLine | null;
};

/** Cena krabic v objednávce (0 = bez krabic). */
export function packagingKc(priced: Pick<PricedCart, "packaging">): number {
  return priced.packaging?.lineTotalKc ?? 0;
}

export type CartInputLine = { sku: string; quantity: number };

export function priceCart(
  input: CartInputLine[],
  shippingMethodId: string,
  index: CatalogIndex,
  options: { shippingMode?: ShippingMode; /** kolik balení 3 l chce zákazník zabalit do krabice */ boxes?: number; /** Zásilkovna zapnutá (ESHOP_ZASILKOVNA=on) */ zasilkovna?: boolean; /** cíl chlazené přepravy (Slovensko = jiný ceník a omezený sortiment) */ destination?: ShippingDestination; /** smí zákazník dostat vzorky zdarma k první begině (false = už čerpal, podle e-mailu) */ tastingGiftEligible?: boolean } = {}
): { ok: true; value: PricedCart } | { ok: false; error: string } {
  const shippingMode = options.shippingMode ?? "flat";
  if (input.length === 0) {
    return { ok: false, error: "Košík je prázdný." };
  }
  if (input.length > MAX_CART_LINES) {
    return { ok: false, error: `Košík může mít nejvýše ${MAX_CART_LINES} položek.` };
  }

  const shipping = getShippingMethod(shippingMethodId, shippingMode, { zasilkovna: options.zasilkovna === true });
  if (!shipping) {
    return { ok: false, error: "Vyberte způsob doručení." };
  }

  const toSlovakia = options.destination === "sk" && shipping.id === "rozvoz";
  const withoutSkLabel: string[] = [];
  const seen = new Set<string>();
  const lines: PricedLine[] = [];
  const weights: (number | null)[] = [];
  let containsAgeRestricted = false;
  let boxEligible = 0;
  let setCount = 0;
  const setFlags: boolean[] = [];
  let otherGoods = false;
  let campaignLeft: number | null = null;
  const packages: Parameters<typeof quoteZasilkovnaShipping>[0][number][] = [];
  for (const item of input) {
    const found = index.getVariant(item.sku);
    if (!found) {
      return { ok: false, error: "Košík obsahuje produkt, který už nenabízíme. Obnovte prosím košík." };
    }
    const { product, variant } = found;
    // vyprodané balení (sold_out) nejde objednat ani podvrženým košíkem
    if (variant.soldOut === true) {
      return { ok: false, error: `${lineName(product, variant)} je vyprodané. Odeberte ho prosím z košíku.` };
    }
    const isSet = isTastingSet(product);
    // set jde objednat jen s úplným výběrem pěti sirupů (přípona SKU)
    if (isSet && choiceFromSku(item.sku) === null) return { ok: false, error: SET_NEEDS_CHOICE };
    // ochutnávka polévek jen se třemi různými polévkami a jen chlazeně nebo osobně (24. 11. 2026)
    if (isSoupPack(product)) {
      if (soupChoiceFromSku(item.sku) === null) return { ok: false, error: SOUP_PACK_NEEDS_CHOICE };
      if (shipping.id === "zasilkovna") return { ok: false, error: SOUP_PACK_NO_ZASILKOVNA };
    }
    const name = withChoice(lineName(product, variant), item.sku);
    // Neověřené alergeny (null) — jediné místo, které platí pro košík,
    // pokladnu i náhradní objednávku; obejít to nejde ani podvrženým košíkem.
    if (!isOrderable(product)) {
      return {
        ok: false,
        error: `Produkt "${product.name}" zatím nelze objednat — doplňujeme u něj povinné údaje o potravině. Odeberte ho prosím z košíku.`,
      };
    }
    if (seen.has(item.sku)) {
      return { ok: false, error: "Košík obsahuje duplicitní položku. Obnovte prosím košík." };
    }
    seen.add(item.sku);
    if (
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > MAX_QUANTITY_PER_LINE
    ) {
      return {
        ok: false,
        error: `Množství u položky "${name}" musí být 1 až ${MAX_QUANTITY_PER_LINE}.`,
      };
    }
    // hlídaný počet kusů (doprodej kapsiček 650 ml) — víc, než zbývá, objednat nejde
    if (variant.stockQty !== undefined && item.quantity > variant.stockQty) {
      return { ok: false, error: `${name}: skladem zbývá už jen ${variant.stockQty} ks. Upravte prosím množství v košíku.` };
    }
    // ochutnávka do provozu: z každé položky nejvýš 1 kus, jen chlazeně nebo osobně
    if (isCafeTastingSku(variant.sku)) {
      if (item.quantity > CAFE_TASTING_MAX_PER_ITEM) return { ok: false, error: CAFE_TASTING_ONE_EACH };
      if (shipping.id === "zasilkovna") return { ok: false, error: CAFE_TASTING_NO_ZASILKOVNA };
    }
    containsAgeRestricted ||= product.isAgeRestricted || isCafeTastingAlcohol(variant.sku);
    // set se na Slovensko přibaluje k chlazenému zboží (sirupy slovenské etikety mají)
    if (toSlovakia && !product.isAgeRestricted && !isSet && !SK_FOOD_INFO[product.slug]) withoutSkLabel.push(product.name);
    if (isBoxEligible(product, variant)) boxEligible += item.quantity;
    if (isSet) {
      setCount += item.quantity;
      if (product.tastingCampaign) campaignLeft = product.tastingCampaign.remaining;
    } else otherGoods = true;
    weights.push(variant.weightGrams);
    setFlags.push(isSet);
    packages.push({ quantity: item.quantity, product, variant });
    lines.push({
      sku: variant.sku,
      name,
      quantity: item.quantity,
      unitPriceKc: variant.priceKc,
      lineTotalKc: variant.priceKc * item.quantity,
    });
  }

  // Vzorky (24. 11. 2026): dárek 2 polévky + 2 sirupy zdarma jen k begině 3 l v akci
  // a jen jednou na zákazníka; bez beginy jen vzorky polévek po 49 Kč s osobním odběrem.
  const tastingSkus = lines.filter((line) => isCafeTastingSku(line.sku)).map((line) => line.sku);
  // Vzorky zdarma (dárek) se do hmotnosti dopravy nepočítají – když by kvůli nim
  // doprava stoupla do dražšího pásma, rozdíl nese Begina (Lucie 12. 12. 2026).
  let freeSamples = new Set<string>();
  if (tastingSkus.length > 0) {
    const hasBegina = cartHasTastingBegina(input.map((item) => item.sku), (sku) => index.getVariant(sku));
    if (!hasBegina) {
      if (!tastingSkus.every(isSoupSampleSku)) return { ok: false, error: CAFE_TASTING_NEEDS_BEGINA };
      if (shipping.id !== PICKUP_METHOD_ID) return { ok: false, error: CAFE_TASTING_PICKUP_ONLY };
    }
    const free = freeTastingSkus(tastingSkus, hasBegina && options.tastingGiftEligible !== false);
    freeSamples = free;
    for (const line of lines) {
      if (free.has(line.sku)) {
        line.unitPriceKc = 0;
        line.lineTotalKc = 0;
        line.name = `${line.name} – zdarma`;
      }
    }
  }

  // Slovensko (16. 11. 2026): bez alkoholu (spotřební daň) a jen zboží,
  // které má slovenské informace o potravině (skFoodInfo.ts).
  if (toSlovakia && containsAgeRestricted) {
    return { ok: false, error: "Alkoholické nápoje na Slovensko nedoručujeme. Odeberte je prosím z košíku, nebo zvolte doručení v České republice." };
  }
  if (toSlovakia && withoutSkLabel.length > 0) {
    return { ok: false, error: `Toto zboží na Slovensko zatím nedoručujeme: ${[...new Set(withoutSkLabel)].join(", ")}. Odeberte ho prosím z košíku, nebo zvolte doručení v České republice.` };
  }

  // Úvodní cena setu platí jen pro zbývající kusy ze 100.
  if (campaignLeft !== null && setCount > campaignLeft) {
    return { ok: false, error: `Za akční cenu už ${campaignLeft === 0 ? "žádný set nezbývá" : `zbývá jen ${campaignLeft} ks`} (${remainingLabel(campaignLeft)}). Upravte prosím množství v košíku.` };
  }
  // Samotný set nejde chlazenou přepravou (ani na Slovensko) — jen Zásilkovnou nebo osobně.
  if (setCount > 0 && !otherGoods && shipping.id === "rozvoz") return { ok: false, error: SET_ONLY_NOT_COLD };

  // Zásilkovna: jen kapsičky sirupu; krabice je v ceně dopravy, volitelné krabice se nepočítají.
  const viaZasilkovna = shipping.id === "zasilkovna";
  const boxes = viaZasilkovna ? 0 : clampBoxes(options.boxes, boxEligible);
  // Nad 400 kg nebo bez známé hmotnosti chlazenou přepravu nejde objednat
  // automaticky — server ji odmítne, i kdyby ji formulář (podvržený) poslal.
  const quote = viaZasilkovna
    ? quoteZasilkovnaShipping(packages)
    : quoteShipping(
        shipping,
        [
          // set se do chlazeného balíku přibaluje a jeho hmotnost dopravu nezdražuje
          ...lines.flatMap((line, i) => (setFlags[i] || freeSamples.has(line.sku) ? [] : [{ sku: line.sku, name: line.name, quantity: line.quantity, weightGrams: weights[i] }])),
          ...boxWeightLines(boxes),
        ],
        shippingMode,
        OPERATOR,
        toSlovakia ? "sk" : "cz"
      );
  if (!quote.available) {
    return { ok: false, error: quote.message };
  }

  const subtotalKc = lines.reduce((sum, line) => sum + line.lineTotalKc, 0);
  const packaging: PricedLine | null =
    boxes > 0
      ? { sku: BOX_SKU, name: BOX_NAME, quantity: boxes, unitPriceKc: BOX_PRICE_KC, lineTotalKc: boxes * BOX_PRICE_KC }
      : null;
  return {
    ok: true,
    value: {
      lines,
      shipping,
      subtotalKc,
      shippingKc: quote.priceKc,
      totalKc: subtotalKc + quote.priceKc + (packaging?.lineTotalKc ?? 0),
      weightGrams: quote.weightGrams,
      containsAgeRestricted,
      discountKc: 0,
      coupons: [],
      packaging,
    },
  };
}

/**
 * Promítne uplatněné slevové kódy do ceny: sleva ze zboží, případně doprava
 * zdarma. Jediné místo, kde se mění celková částka — z ní pak vychází
 * objednávka, QR platba převodem i částka pro platbu kartou.
 */
export function withCoupons(
  priced: PricedCart,
  result: { applied: AppliedCoupon[]; discountKc: number; freeShipping: boolean }
): PricedCart {
  const discountKc = Math.min(result.discountKc, priced.subtotalKc);
  const shippingKc = result.freeShipping ? 0 : priced.shippingKc;
  return {
    ...priced,
    coupons: result.applied,
    discountKc,
    shippingKc,
    totalKc: priced.subtotalKc - discountKc + shippingKc + packagingKc(priced),
  };
}
