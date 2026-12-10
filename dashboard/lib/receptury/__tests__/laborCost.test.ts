import { describe, expect, it } from "vitest";
import { laborCost } from "../productionCost";

describe("laborCost (Lucie 10. 12. 2026)", () => {
  it("40 Kč za 3l beginu, 7 Kč za sáček 500/650 ml, ostatní 0", () => {
    expect(laborCost([{ volumeMl: 3000, quantity: 2 }])).toBe(80);
    expect(laborCost([{ volumeMl: 500, quantity: 3 }, { volumeMl: 650, quantity: 1 }])).toBe(28);
    expect(laborCost([{ volumeMl: 200, quantity: 1 }, { volumeMl: null, quantity: 4 }])).toBe(0);
  });
});
