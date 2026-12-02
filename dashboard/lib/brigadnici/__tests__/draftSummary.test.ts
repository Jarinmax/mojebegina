import { describe, expect, it } from "vitest";
import { perPortion, sumIngredients } from "../draftSummary";

describe("souhrn surovin návrhu receptu", () => {
  it("sečte stejnou surovinu a převede kg na g", () => {
    const s = sumIngredients([
      { kind: "ingredient", name: "Cibule", amount: 200, unit: "g" },
      { kind: "step", name: null, amount: null, unit: null },
      { kind: "ingredient", name: "cibule ", amount: 50, unit: "g" },
      { kind: "ingredient", name: "Brambory", amount: 2, unit: "kg" },
    ]);
    expect(s).toEqual([
      { name: "Cibule", amount: 250, unit: "g", times: 2 },
      { name: "Brambory", amount: 2000, unit: "g", times: 1 },
    ]);
  });
  it("na porci", () => {
    expect(perPortion(2000, 8)).toBe(250);
    expect(perPortion(100, null)).toBeNull();
  });
});
