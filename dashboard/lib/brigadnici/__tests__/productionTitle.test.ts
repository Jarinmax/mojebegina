import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/client", () => ({ db: {} }));
vi.mock("@/lib/receptury/recipesServer", () => ({ loadRecipes: async () => ({ recipes: [] }) }));
vi.mock("@/lib/receptury/productionRuns", () => ({}));
vi.mock("../server", () => ({}));
const { matchRecipe, parseProductionTitle } = await import("../production");

describe("výrobní úkol z textu", () => {
  it("název a počet", () => {
    expect(parseProductionTitle("🍲 Výroba: Tomatová polévka – 8 begin")).toEqual({ name: "Tomatová polévka", count: 8 });
    expect(parseProductionTitle("Výroba: Kulajda - 1 begina\npodrobnosti")).toEqual({ name: "Kulajda", count: 1 });
    expect(parseProductionTitle("Uklidit sklad")).toBeNull();
  });
  it("recept bez diakritiky", () => {
    const r = [{ slug: "tomatova-polevka", name: "Tomatová polévka" }, { slug: "kulajda", name: "Kulajda" }];
    expect(matchRecipe(r, "tomatova  polevka")?.slug).toBe("tomatova-polevka");
    expect(matchRecipe(r, "Gulas")).toBeNull();
  });
});
