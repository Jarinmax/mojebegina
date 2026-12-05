import { describe, expect, it } from "vitest";
import { countsFromNote, piecePay } from "../pay";

describe("odměna za kusy", () => {
  it("beginy + sáčky", () => {
    const r = piecePay({ beginy: 10, sacky: 12 }, { perBeginaKc: 40, perSacekKc: 7 }, "Dýňová");
    expect(r.amountKc).toBe(484);
    expect(r.note).toBe("10 begin × 40 Kč + 12 sáčků 500 ml × 7 Kč – Dýňová");
    expect(countsFromNote(r.note)).toEqual({ beginy: 10, sacky: 12 });
  });
  it("jen sáčky / jen beginy", () => {
    expect(piecePay({ beginy: 0, sacky: 3 }, { perBeginaKc: 40, perSacekKc: 7 }).note).toBe("3 sáčky 500 ml × 7 Kč");
    expect(piecePay({ beginy: 1, sacky: 0 }, { perBeginaKc: 40, perSacekKc: 7 }).amountKc).toBe(40);
    expect(countsFromNote("10 begin × 40 Kč")).toEqual({ beginy: 10, sacky: 0 });
    expect(countsFromNote("jídlo")).toBeNull();
  });
});
