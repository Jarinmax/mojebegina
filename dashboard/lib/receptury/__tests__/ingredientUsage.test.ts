import { describe, expect, it } from "vitest";
import { ingredientUsage, packagingUsage, usageTotal, beginasPerKg } from "../ingredientUsage";
import type { Recipe, RecipeIngredient } from "../recipes";

const ing = (id: string, kind: "surovina" | "obal" = "surovina"): RecipeIngredient => ({ id, kind, code: id, name: id, priceUnit: "kg", priceKc: 100, note: null });
const recipe = (name: string, batchMl: number, items: Recipe["items"], archived = false, variants: Recipe["variants"] = []): Recipe => ({ slug: name, category: "x", name, batchMl, note: null, archived, items, variants });

describe("ceník – kde se surovina používá", () => {
  it("přepočte na beginu 3 l, sečte řádky téže suroviny, archivované vynechá", () => {
    const badyan = ing("badyan");
    const map = ingredientUsage([
      recipe("Svařák Deluxe", 3000, [{ ingredient: badyan, quantity: 1.2, unit: "g" }]),
      recipe("Malinový svařák (nealko)", 6000, [{ ingredient: badyan, quantity: 1, unit: "g" }, { ingredient: badyan, quantity: 1, unit: "g" }]),
      recipe("Starý", 3000, [{ ingredient: badyan, quantity: 9, unit: "g" }], true),
    ]);
    expect(map.get("badyan")).toEqual([
      { recipe: "Malinový svařák (nealko)", amount: "1 g", quantity: 1, unit: "g" },
      { recipe: "Svařák Deluxe", amount: "1,2 g", quantity: 1.2, unit: "g" },
    ]);
    expect(usageTotal(map.get("badyan")!)).toBe("2,2 g");
    expect(beginasPerKg(map.get("badyan")!)).toBe("1 kg vystačí zhruba na 910 begin");
  });
  it("obaly: ke kterým balením patří", () => {
    const map = packagingUsage([recipe("Dýňová polévka", 3000, [], false, [{ label: "3 l", volumeMl: 3000, packagingCodes: ["sacek-3l", "krabice-3l"], salePriceHal: null }])]);
    expect(map.get("krabice-3l")).toEqual(["Dýňová polévka 3 l"]);
  });
});
