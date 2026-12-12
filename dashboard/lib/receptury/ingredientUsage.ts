// Ceník surovin a obalů (Lucie 12. 12. 2026): u každé suroviny, ve kterých výrobcích
// se používá a kolik jí jde do jedné beginy 3 l; u obalů, ke kterým balením patří.
// Čistá funkce – ceník vidí jen Jarin a Lucie (isInvoiceIssuer), receptury zůstávají tajné.
import { formatQuantity, type Recipe } from "./recipes";

export type IngredientUse = { recipe: string; amount: string | null; quantity: number; unit: Recipe["items"][number]["unit"] };

const BEGINA_ML = 3000;

export function ingredientUsage(recipes: readonly Recipe[]): Map<string, IngredientUse[]> {
  const out = new Map<string, IngredientUse[]>();
  const push = (id: string, use: IngredientUse) => {
    const list = out.get(id) ?? [];
    list.push(use);
    out.set(id, list);
  };
  for (const recipe of recipes) {
    if (recipe.archived) continue;
    const sums = new Map<string, { quantity: number; unit: Recipe["items"][number]["unit"] }>();
    for (const item of recipe.items) {
      const prev = sums.get(item.ingredient.id);
      sums.set(item.ingredient.id, { quantity: (prev?.quantity ?? 0) + item.quantity, unit: item.unit });
    }
    for (const [id, { quantity, unit }] of sums) {
      const per3l = recipe.batchMl > 0 ? (quantity * BEGINA_ML) / recipe.batchMl : quantity;
      const rounded = Math.round(per3l * 100) / 100;
      push(id, { recipe: recipe.name, amount: formatQuantity(rounded, unit), quantity: rounded, unit });
    }
  }
  for (const list of out.values()) list.sort((a, b) => a.recipe.localeCompare(b.recipe, "cs"));
  return out;
}

/** Obaly: kód obalu → balení, ke kterým patří (např. „Svařák Deluxe 3 l“). */
export function packagingUsage(recipes: readonly Recipe[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const recipe of recipes) {
    if (recipe.archived) continue;
    for (const variant of recipe.variants) {
      for (const code of variant.packagingCodes ?? []) {
        const list = out.get(code) ?? [];
        const label = `${recipe.name} ${variant.label}`.trim();
        if (!list.includes(label)) list.push(label);
        out.set(code, list);
      }
    }
  }
  for (const list of out.values()) list.sort((a, b) => a.localeCompare(b, "cs"));
  return out;
}

/** Součet „po jedné begině od každého výrobku“ – jen když mají všechny řádky stejnou jednotku (Lucie 12. 12. 2026). */
export function usageTotal(uses: readonly IngredientUse[]): string | null {
  if (uses.length < 2 || uses.some((use) => use.unit !== uses[0].unit)) return null;
  return formatQuantity(Math.round(uses.reduce((sum, use) => sum + use.quantity, 0) * 100) / 100, uses[0].unit);
}

/** „1 kg vystačí zhruba na N begin“ – průměr výrobků, jen pro g/ml (Lucie 12. 12. 2026). */
export function beginasPerKg(uses: readonly IngredientUse[]): string | null {
  if (uses.length === 0 || uses.some((use) => use.unit !== uses[0].unit) || (uses[0].unit !== "g" && uses[0].unit !== "ml")) return null;
  const avg = uses.reduce((sum, use) => sum + use.quantity, 0) / uses.length;
  if (avg <= 0) return null;
  const count = 1000 / avg;
  const rounded = count >= 100 ? Math.round(count / 10) * 10 : Math.round(count);
  return `1 ${uses[0].unit === "g" ? "kg" : "l"} vystačí zhruba na ${rounded.toLocaleString("cs-CZ")} begin`;
}
