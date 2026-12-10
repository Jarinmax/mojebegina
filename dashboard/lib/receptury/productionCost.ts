// Náklad objednávek ve výrobní tabulce (Jarin 27. 11. 2026): suroviny + obal
// podle Nákladů a marží. Jen pro Lucii a Jarina — volající ověří isInvoiceIssuer.
import { ESHOP_SLUG_ALIASES, calcVariant, type Recipe } from "./recipes";

export type CostItem = { name: string; quantity: number; productSlug?: string | null; volumeMl?: number | null };
export type OrderCost = { costKc: number; unknown: string[] };

/** e-shopový slug výrobku → receptura (opačný směr k ESHOP_SLUG_ALIASES). */
export function recipeByProductSlug(recipes: Recipe[]): Map<string, Recipe> {
  const map = new Map<string, Recipe>();
  for (const recipe of recipes) map.set(ESHOP_SLUG_ALIASES[recipe.slug] ?? recipe.slug, recipe);
  return map;
}

export function orderCost(items: CostItem[], recipes: Map<string, Recipe>, packaging: ReadonlyMap<string, number>): OrderCost {
  let costKc = 0;
  const unknown: string[] = [];
  for (const item of items) {
    const recipe = item.productSlug ? recipes.get(item.productSlug) : undefined;
    const variant = recipe?.variants.find((v) => v.volumeMl === item.volumeMl);
    if (!recipe || !variant) {
      unknown.push(item.name);
      continue;
    }
    costKc += calcVariant(recipe, variant, packaging).totalKc * item.quantity;
  }
  return { costKc, unknown };
}

/**
 * Práce na výrobě (Lucie 10. 12. 2026): Jirka dostává 40 Kč za hotovou 3l beginu
 * a 7 Kč za naplněný sáček 500/650 ml. Počítá se u každé begin, i u těch, které
 * vyrobil Jarin (jeho čas taky něco stojí) — objednávka nejde spárovat s várkou.
 */
export const LABOR_KC_3L = 40;
export const LABOR_KC_POUCH = 7;
export function laborCost(items: Pick<CostItem, "volumeMl" | "quantity">[]): number {
  let kc = 0;
  for (const item of items) {
    if (item.volumeMl === 3000) kc += LABOR_KC_3L * item.quantity;
    else if (item.volumeMl === 500 || item.volumeMl === 650) kc += LABOR_KC_POUCH * item.quantity;
  }
  return kc;
}
