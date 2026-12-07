import { describe, expect, it } from "vitest";
import { batchCountFor, batchLinesFor, packLabel, packOptionsFor, packTotalMl, readPackaging, runFactor, runPieces } from "../runPackaging";

describe("balení ve výrobě (Lucie 7. 12. 2026)", () => {
  const form = { beginy: "5", sacky500: "4", ochutnavky108: "2" } as Record<string, string>;
  it("sirup nabízí beginy, sáčky 500 ml a ochutnávky 108 ml; polévka jen beginy", () => {
    expect(packOptionsFor("sirupy").map((o) => o.volumeMl)).toEqual([3000, 500, 108]);
    expect(packOptionsFor("polevky").map((o) => o.volumeMl)).toEqual([3000]);
    expect(readPackaging("polevky", (f) => form[f] ?? "")).toEqual([{ volumeMl: 3000, count: 5 }]);
  });
  it("spočítá objem, várky a popisek", () => {
    const lines = readPackaging("sirupy", (f) => form[f] ?? "");
    expect(packTotalMl(lines)).toBe(17216);
    expect(batchCountFor(17216, 3000)).toBe(6);
    expect(batchCountFor(216, 3000)).toBe(1);
    expect(packLabel(lines)).toBe("5 begin 3 l + 4 sáčky 500 ml + 2 ochutnávkové kapsičky 108 ml");
    expect(runFactor({ batchCount: 6, batchMl: 3000, packaging: lines, totalMl: 17216 })).toBeCloseTo(5.7387, 3);
    expect(runPieces({ batchCount: 6, batchMl: 3000, packaging: lines, totalMl: 17216 })).toEqual({ beginy: 5, sacky500: 4, ochutnavky: 2 });
    expect(batchLinesFor(lines)).toEqual([{ volumeMl: 3000, quantity: 5 }, { volumeMl: 500, quantity: 4 }, { volumeMl: 100, quantity: 2 }]);
  });
  it("starší várka bez balení = počet begin", () => {
    expect(runFactor({ batchCount: 8, batchMl: 3000 })).toBe(8);
    expect(runPieces({ batchCount: 8, batchMl: 3000, packaging: null })).toEqual({ beginy: 8, sacky500: 0, ochutnavky: 0 });
    expect(readPackaging("sirupy", () => "")).toEqual([]);
  });
});
